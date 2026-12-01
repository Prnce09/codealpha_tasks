import 'dotenv/config';
import mongoose from 'mongoose';
import { app } from './src/app.js';
import { connectDB } from './src/config/db.js';

try {
  await connectDB();
  const port = process.env.PORT || 3000;
  const server = app.listen(port, () => console.log(`Restaurant API listening on port ${port}`));

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.once(signal, () => server.close(async () => {
      await mongoose.disconnect();
    }));
  }
} catch (error) {
  console.error(error.message.startsWith('Set MONGODB_URI')
    ? error.message
    : `Database startup failed (${error.name}). Check MONGODB_URI and Atlas network access.`);
  await mongoose.disconnect();
  process.exitCode = 1;
}
