import Order from "../modules/order.js";
import Product from "../modules/Product.js";
import { isAdmin } from "./UserController.js";

export async function createOrder(req, res) {
  //ORD000001

  // If there is no authorized user
  if (req.user == null) {
    req.status(401).json({
      message: "Unauthorized",
    });
    return;
  }

  //  generating an order Id
  try {
    const latestOrder = await Order.findOne().sort({ date: -1 });

    let orderId = "ODR000001";

    if (latestOrder != null) {
      let latestOrderId = latestOrder.orderId;
      let latestOrderNumberString = latestOrderId.replace("ORD", "");
      let latestOrderNumber = parseInt(latestOrderNumberString);

      let newOrderNumber = latestOrderNumber + 1;
      let newOrderNumberString = newOrderNumber.toString().padStart(6, "0");

      orderId = "ORD" + newOrderNumberString;
    }

    // Adding borrowing items into the products array
    const items = [];
    let total = 0;

    for (let i = 0; i < req.body.items.length; i++) {
      // veryfying whwther there is such product in the database with a given productId
      const product = await Product.findOne({
        productId: req.body.items[i].productId,
      });

      if (product == null) {
        return res.status(400).json({
          message: `Product with ID ${req.body.items[i].productId} not found..!`,
        });
      }

      //   Veryifying whether the given amount is present in the actual stock
      if (product.stock < req.body.items[i].quantity) {
        return res.status(400).json({
          message: `Only ${product.stock} items available for item ${req.body.items[i].name}`,
        });
      }

      //   Adding product to the items array
      items.push({
        productId: product.productId,
        name: product.name,
        price: product.price,
        quantity: req.body.items[i].quantity,
        image: product.images[0],
      });

      total += product.price * req.body.items[i].quantity;
    }

    let name = req.body.name;
    if (name == null) {
      name = req.user.firstName + " " + req.user.lastName;
    }

    // creating a new order
    const newOrder = new Order({
      orderId: orderId,
      email: req.user.email,
      name: name,
      address: req.body.address,
      total: total,
      items: items,
      phone: req.body.phone,
    });

    // saving new order
    await newOrder.save();

    // Updating the stock
    for (let i = 0; i < items.length; i++) {
      await Product.updateOne(
        { productId: items[i].productId },
        { $inc: { stock: -items[i].quantity } },
      );
    }
    //  what is  $inc:
    //$inc is a MongoDB update operator that increments or decrements a numeric field by a specified amount.

    return res.json({
      message: "Order placed successfully..!",
      orderId: orderId,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Error placing order..!",
      error: error.message,
    });
  }
}

// Read Orders
export async function getOrders(req, res) {
  if (req.user == null) {
    res.status(401).json({
      message: "Unauthorized",
    });
    return;
  }

  if (isAdmin(req)) {
    // If the user is admin , he can see all the items
    const orders = await Order.find().sort({ date: -1 });
    res.json(orders);
  } else {
    // If user is a normal user , he can only see his own orders relavent with his email
    const orders = (await Order.find({ email: req.user.email })).sort({
      date: -1,
    });

    res.json(orders);
  }
}
