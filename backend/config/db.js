const mongoose = require('mongoose');
const path = require('path');
const fs = require('fs');

let embeddedServer = null;

async function connectDB() {
  const mongoUri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/karandeep_restaurant';
  const allowEmbedded =
    process.env.NODE_ENV !== 'production' && process.env.ALLOW_EMBEDDED_MONGO === 'true';

  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: allowEmbedded ? 4500 : 10000,
    });
    console.log(`[MongoDB] Connected to external MongoDB: ${mongoUri}`);
    return mongoose.connection;
  } catch (err) {
    if (!allowEmbedded) {
      console.error('[MongoDB] Connection failed and ALLOW_EMBEDDED_MONGO is false:', err.message);
      throw err;
    }
    console.log('[MongoDB] Local mongod not running on MONGO_URI; starting persistent embedded MongoDB...');
    const { MongoMemoryServer } = require('mongodb-memory-server');
    const dbPath = path.join(__dirname, '..', '.local-mongo-data');
    if (!fs.existsSync(dbPath)) {
      fs.mkdirSync(dbPath, { recursive: true });
    }
    embeddedServer = await MongoMemoryServer.create({
      instance: {
        dbName: 'karandeep_restaurant',
        dbPath,
        storageEngine: 'wiredTiger',
      },
    });
    const uri = embeddedServer.getUri('karandeep_restaurant');
    await mongoose.connect(uri);
    console.log(`[MongoDB] Connected to persistent embedded MongoDB at ${dbPath}`);
    return mongoose.connection;
  }
}

async function disconnectDB() {
  await mongoose.disconnect();
  if (embeddedServer) {
    await embeddedServer.stop();
    embeddedServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
