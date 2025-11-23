import mongoose, { ConnectionStates, Mongoose } from 'mongoose';

/**
 * The MongoDB connection string.
 *
 * It should be defined in your environment as `MONGODB_URI`.
 * For example (in `.env.local`):
 *   MONGODB_URI=mongodb+srv://user:password@cluster.mongodb.net/my-db
 */
const MONGODB_URI: string | undefined = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  // Fail fast if the connection string is missing – this is a configuration error.
  throw new Error('Please define the MONGODB_URI environment variable inside `.env.local`.');
}

/**
 * Shape of the cached connection object stored on the Node.js global scope.
 *
 * This prevents creating multiple Mongoose connections in development when
 * Next.js hot-reloads or re-imports modules.
 */
interface MongooseCache {
  conn: Mongoose | null;
  promise: Promise<Mongoose> | null;
}

/**
 * We augment the Node.js global type with `mongoose` so TypeScript
 * understands that we intentionally attach a cache to `global`.
 */
declare global {
  // `var` is required to merge with the NodeJS.Global interface.
  // eslint-disable-next-line no-var
  var mongoose: MongooseCache | undefined;
}

// Use the existing cached instance in development, or create a new one.
const cached: MongooseCache = global.mongoose ?? { conn: null, promise: null };

if (!global.mongoose) {
  global.mongoose = cached;
}

/**
 * Establishes (or reuses) a Mongoose connection to MongoDB.
 *
 * This function is safe to call from both server components and API routes.
 * It uses a global cache to avoid opening multiple connections during
 * development and serverless re-invocations.
 */
export async function connectToDatabase(): Promise<Mongoose> {
  // If we already have a live connection, reuse it.
  if (cached.conn) {
    return cached.conn;
  }

  // If there is no existing connection promise, create one.
  if (!cached.promise) {
    const mongooseOptions = {
      // Add any Mongoose connection options you need here.
      // For example, you can enable debug logging in development:
      //   autoIndex: process.env.NODE_ENV !== 'production',
    } satisfies Parameters<typeof mongoose.connect>[1];

    cached.promise = mongoose.connect(MONGODB_URI, mongooseOptions);
  }

  try {
    cached.conn = await cached.promise;
  } catch (error) {
    // Reset the cached promise on failure so that future calls can retry.
    cached.promise = null;
    throw error;
  }

  return cached.conn;
}

/**
 * Convenience helper to check if Mongoose currently considers itself
 * connected. This can be useful for health checks or debugging.
 */
export function getMongooseConnectionState(): ConnectionStates {
  return mongoose.connection.readyState;
}
