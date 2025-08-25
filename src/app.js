require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const MongoStore = require('connect-mongo');

const path = require('path');
const session = require('express-session');
const expressLayouts = require('express-ejs-layouts');
const appRouter = require('./routes/app.routes');

const app = express();

//Middlewares
app.use(express.urlencoded({ extended: true })); //pass form data

//Session middleware
app.use(
  session({
    secret: process.env.JWT_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === 'production',
      maxAge: 24 * 60 * 60 * 100, //24hrs
    },
    store: MongoStore.create({
      mongoUrl: process.env.MONGODB_URL,
      ttl: 24 * 60 * 60 * 100, //24hrs
    }),
  }),
);

//View engine setup
app.use(expressLayouts);
app.set('layout', 'layout');
app.set('layout extractScripts', true);
app.set('layout extractStyles', true);
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

//Connect DB
mongoose
  .connect(process.env.MONGODB_URL)
  .then(() => {
    console.log('DB Connected successfully');
  })
  .catch(err => {
    console.log(`Error connecting to DB, ${err.message}`);
  });

//Routes
app.use(appRouter);

//Start the server
const PORT = process.env.PORT || 5000;
app.listen(PORT, console.log(`Server is up and running on ${PORT}`));
