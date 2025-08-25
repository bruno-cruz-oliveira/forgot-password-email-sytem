const { default: mongoose } = require('mongoose');

//User model
const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
    },
    password: {
      type: String,
      required: true,
    },
    resetPasswordToken: String,
    resetPasswordExpires: Date,
  },
  {
    timestamps: true,
  },
);

//Compile schema --> model
const User = mongoose.model('User', userSchema);

module.exports = User;
