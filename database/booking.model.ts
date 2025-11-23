import mongoose, { Document, Model, Schema, Types } from 'mongoose';
import type { EventDocument } from './event.model';

/**
 * Booking attributes used to create a booking.
 */
export interface BookingAttrs {
  eventId: Types.ObjectId;
  email: string;
}

export interface BookingDocument extends BookingAttrs, Document {
  createdAt: Date;
  updatedAt: Date;
  // Optional populated reference helper (not stored in DB schema definition itself).
  event?: EventDocument;
}

export interface BookingModel extends Model<BookingDocument> {}

const BookingSchema = new Schema<BookingDocument, BookingModel>(
  {
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true, // index for faster lookups per event
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
  },
  {
    timestamps: true,
    strict: true,
  }
);

/**
 * Basic email validation using a conservative regular expression.
 */
function isValidEmail(email: string): boolean {
  // Intentionally simple and conservative regex suitable for most applications.
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Pre-save hook to validate:
 * - the email format
 * - the referenced event exists before creating a booking.
 */
BookingSchema.pre('save', async function preSave(next) {
  const doc = this as BookingDocument;

  if (!isValidEmail(doc.email)) {
    return next(new Error('Invalid email address for booking.'));
  }

  try {
    const EventModel = mongoose.model<EventDocument>('Event');
    const eventExists = await EventModel.exists({ _id: doc.eventId }).lean();

    if (!eventExists) {
      return next(new Error('Cannot create booking: referenced event does not exist.'));
    }

    return next();
  } catch (error) {
    return next(error as Error);
  }
});

// Ensure we reuse the model if it is already compiled (important in Next.js).
export const Booking: BookingModel =
  (mongoose.models.Booking as BookingModel | undefined) ||
  mongoose.model<BookingDocument, BookingModel>('Booking', BookingSchema);
