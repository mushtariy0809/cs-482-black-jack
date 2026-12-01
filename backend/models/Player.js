
const mongoose = require('mongoose');

const playerSchema = new mongoose.Schema({
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: true
  },
  role: {
    type: String,
    enum: ['player', 'admin'],
    default: 'player'
  },
  chips: {
    type: Number,
    default: 1000,
    min: 0
  },
  profilePicture: {
    type: String,
    default: ''
  },
  profileLevel: {
    type: String,
    enum: ['rookie', 'beginner', 'intermediate', 'expert', 'master'],
    default: 'rookie'
  },
  friends: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Player'
  }],
  sentFriendRequests: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Player'
  }],
  receivedFriendRequests: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Player'
  }]
}, {
  timestamps: true
});

// Find a player by username
playerSchema.statics.findByUsername = function(username) {
  return this.findOne({ username: username });
};

// Find a player by email
playerSchema.statics.findByEmail = function(email) {
  return this.findOne({ email: email.toLowerCase().trim() });
};

// Update a player's profile
playerSchema.statics.updateProfile = function(playerId, updates) {
  const allowedUpdates = {};

  if (updates.username !== undefined) {
    allowedUpdates.username = updates.username;
  }

  if (updates.profilePicture !== undefined) {
    allowedUpdates.profilePicture = updates.profilePicture;
  }

  if (updates.profileLevel !== undefined) {
    allowedUpdates.profileLevel = updates.profileLevel;
  }

  return this.findByIdAndUpdate(
    playerId,
    { $set: allowedUpdates },
    { returnDocument: 'after', runValidators: true }
  );
};

module.exports = mongoose.model('Player', playerSchema);
