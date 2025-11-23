import mongoose, { Document, Model, Schema } from 'mongoose';

/**
 * Event document shape used throughout the application.
 */
export interface EventAttrs {
  title: string;
  slug?: string; // auto-generated; optional on input
  description: string;
  overview: string;
  image: string;
  venue: string;
  location: string;
  date: string; // stored in ISO 8601 date format (YYYY-MM-DD)
  time: string; // stored in HH:mm (24-hour) format
  mode: string; // e.g. "online", "offline", "hybrid"
  audience: string;
  agenda: string[];
  organizer: string;
  tags: string[];
}

export interface EventDocument extends EventAttrs, Document {
  createdAt: Date;
  updatedAt: Date;
}

export interface EventModel extends Model<EventDocument> {}

const EventSchema = new Schema<EventDocument, EventModel>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, unique: true, index: true },
    description: { type: String, required: true, trim: true },
    overview: { type: String, required: true, trim: true },
    image: { type: String, required: true, trim: true },
    venue: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    date: { type: String, required: true },
    time: { type: String, required: true },
    mode: { type: String, required: true, trim: true },
    audience: { type: String, required: true, trim: true },
    agenda: { type: [String], required: true },
    organizer: { type: String, required: true, trim: true },
    tags: { type: [String], required: true },
  },
  {
    timestamps: true,
    strict: true,
  }
);

/**
 * Helper: generate a URL-friendly slug from a title.
 */
function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '') // remove invalid chars
    .replace(/\s+/g, '-') // collapse whitespace into single dashes
    .replace(/-+/g, '-'); // collapse multiple dashes
}

/**
 * Helper: ensure `date` is stored in ISO 8601 date-only format (YYYY-MM-DD).
 */
function normalizeDate(date: string): string {
  const parsed = new Date(date);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('Invalid event date. Please provide a valid date string.');
  }

  // Use UTC date to avoid timezone inconsistencies.
  const year = parsed.getUTCFullYear();
  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const day = String(parsed.getUTCDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

/**
 * Helper: normalize time to HH:mm (24-hour) format.
 */
function normalizeTime(time: string): string {
  // Accept basic "HH:mm" or "H:m" inputs and normalize them.
  const match = time.match(/^(\d{1,2}):(\d{1,2})$/);
  if (!match) {
    throw new Error('Invalid event time. Expected HH:mm format.');
  }

  const hours = Number(match[1]);
  const minutes = Number(match[2]);

  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    throw new Error('Invalid event time. Hours must be 0-23 and minutes 0-59.');
  }

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/**
 * Pre-save hook to:
 * - validate required string and array fields are non-empty
 * - normalize date/time fields
 * - generate or update the slug when the title changes.
 */
EventSchema.pre('save', function preSave(next) {
  const doc = this as EventDocument;

  // Validate required string fields are not empty after trimming.
  const requiredStringFields: (keyof EventAttrs)[] = [
    'title',
    'description',
    'overview',
    'image',
    'venue',
    'location',
    'date',
    'time',
    'mode',
    'audience',
    'organizer',
  ];

  for (const field of requiredStringFields) {
    const value = doc[field];
    if (typeof value !== 'string' || value.trim().length === 0) {
      return next(new Error(`Field "${field}" is required and cannot be empty.`));
    }
  }

  // Validate required array fields are non-empty.
  const requiredArrayFields: (keyof EventAttrs)[] = ['agenda', 'tags'];
  for (const field of requiredArrayFields) {
    const value = doc[field];
    if (!Array.isArray(value) || value.length === 0) {
      return next(new Error(`Field "${field}" is required and cannot be empty.`));
    }
  }

  try {
    // Normalize date and time into consistent formats.
    doc.date = normalizeDate(doc.date);
    doc.time = normalizeTime(doc.time);
  } catch (error) {
    return next(error as Error);
  }

  // Only generate a new slug if the title was modified.
  if (doc.isModified('title') || !doc.slug) {
    doc.slug = generateSlug(doc.title);
  }

  return next();
});

// Ensure we reuse the model if it is already compiled (important in Next.js).
export const Event: EventModel =
  (mongoose.models.Event as EventModel | undefined) ||
  mongoose.model<EventDocument, EventModel>('Event', EventSchema);
