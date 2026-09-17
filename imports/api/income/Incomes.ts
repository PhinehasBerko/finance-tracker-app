import { Mongo } from 'meteor/mongo';
import SimpleSchema from 'simpl-schema';
import 'meteor/aldeed:collection2/dynamic';

export type IncomeSource = 'salary' | 'freelance' | 'gift' | 'parent' | 'other';

export interface IncomeDoc {
  _id?: string;
  userId: string;
  idempotencyKey: string;
  amount: number;
  source: IncomeSource;
  description?: string;
  accountType?: string;
  occurredAt: Date;
  isRecurring: boolean;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export const IncomeCollection = new Mongo.Collection<IncomeDoc>('income');

export const MeteorIdRegEx = /^[a-zA-Z0-9]{17}$/;

export const incomeSchema = new SimpleSchema({
  userId: {
    type: String,
    regEx: MeteorIdRegEx,
  },
  idempotencyKey: {
    type: String,
    min: 4,
    max: 128,
  },
  amount: {
    type: Number,
    min: 0.01,
  },
  accountType: {
    type: String,
    allowedValues: ['bank-account','mtn-momo','telecel-cash'],
    optional: true,
  },
  source: {
    type: String,
    allowedValues: ['salary', 'freelance', 'gift', 'parent', 'other'],
    max: 100,
  },
  description: {
    type: String,
    optional: true,
    max: 500,
  },
  isRecurring: {
    type: Boolean,
    defaultValue: false,
  },
  occurredAt: {
    type: Date,
  },
  createdAt: {
    type: Date,
    autoValue() {
      if (this.isInsert) return new Date();
      if (this.isUpsert) return { $setOnInsert: new Date() };
      this.unset();
    },
  },
  updatedAt: {
    type: Date,
    autoValue() {
      if (this.isInsert || this.isUpdate) return new Date();
      if (this.isUpsert) return new Date();
      this.unset();
    },
  },
  deletedAt: {
    type: Date,
    optional: true,
    defaultValue: null,
  },
});

let collection2Initialized = false;

export async function initIncomeSchema(): Promise<void> {
  if (collection2Initialized) return;
  await Collection2.load();
  IncomeCollection.attachSchema(incomeSchema);
  collection2Initialized = true;
}