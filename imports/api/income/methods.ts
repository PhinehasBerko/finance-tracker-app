import { Meteor } from 'meteor/meteor';
import { DDPRateLimiter } from 'meteor/ddp-rate-limiter';
import { ValidatedMethod } from 'meteor/mdg:validated-method';
import SimpleSchema from 'simpl-schema';
import { IncomeCollection} from './Incomes';
import { roundCurrency } from '../../lib/money';

export type IncomeSource = 'salary' | 'freelance' | 'gift' | 'parent' | 'other';

export interface InsertIncomeProps {
  idempotencyKey: string;
  accountType: string;
  amount: number;
  occurredAt: Date;
  source: IncomeSource;
  description?: string;
  isRecurring: boolean;
}

// export interface UpdateIncomeChanges {
//   accountId?: string;
//   amount?: number;
//   occurredAt?: Date;
//   source?: IncomeSource;
//   description?: string;
//   isRecurring?: boolean;
// }

// export interface UpdateIncomeInput {
//   idempotencyKey: string;
//   incomeId: string;
//   changes: UpdateIncomeChanges;
// }

// export interface RemoveIncomeInput {
//   incomeId: string;
// }

// const incomeItemSchema = new SimpleSchema({
//   accountId: { type: String, regEx: MeteorIdRegEx, optional: true },
//   amount: { type: Number, min: 0.01 },
//   occurredAt: { type: Date },
//   source: {
//     type: String,
//     allowedValues: ['salary', 'freelance', 'gift', 'parent', 'other'],
//     max: 100,
//   },
//   description: { type: String, max: 500, optional: true },
//   isRecurring: { type: Boolean },
// });

const insertIncomeSchema = new SimpleSchema({
  idempotencyKey: { type: String, min: 4, max: 128 },
  accountType: { 
    type: String, 
    allowedValues: ['bank-account', 'mtn-momo','telecel-cash']
   },
  amount: { type: Number, min: 0.01 },
  occurredAt: { type: Date },
  source: {
    type: String,
    allowedValues: ['salary', 'freelance', 'gift', 'parent', 'other'],
    max: 100,
  },
  description: { type: String, max: 500, optional: true },
  isRecurring: { type: Boolean },
});

// const updatableIncomeFieldsSchema = new SimpleSchema({
//   accountId: { type: String, regEx: MeteorIdRegEx, optional: true },
//   amount: { type: Number, min: 0.01, optional: true },
//   occurredAt: { type: Date, optional: true },
//   source: {
//     type: String,
//     allowedValues: ['salary', 'freelance', 'gift', 'parent', 'other'],
//     max: 100,
//     optional: true,
//   },
//   description: { type: String, max: 500, optional: true },
//   isRecurring: { type: Boolean, optional: true },
// });

// const updateIncomeSchema = new SimpleSchema({
//   idempotencyKey: { type: String, min: 4, max: 128 },
//   incomeId: { type: String, min: 1 },
//   changes: { type: updatableIncomeFieldsSchema },
// });

// const removeIncomeSchema = new SimpleSchema({
//   incomeId: { type: String, min: 1 },
// });

export const insertIncome = new ValidatedMethod({
  name: 'income.insert',
  validate: insertIncomeSchema.validator(),

  async run({ 
    idempotencyKey, 
    accountType, 
    amount, 
    occurredAt, 
    source, 
    description, 
    isRecurring,
   }: InsertIncomeProps) {
    if (!this.userId) {
      throw new Meteor.Error('not-authorized', 'You must be logged in to enter income.');
    }

    const existing = await IncomeCollection.findOneAsync({
      userId: this.userId,
      idempotencyKey,
      deletedAt: null,
    });

    if (existing) {
      return { success: true, replayed: true, insertedId: existing._id };
    }

    const now = new Date();
    const insertedId = await IncomeCollection.insertAsync({
      userId: this.userId,
      idempotencyKey,
      accountType,
      amount: roundCurrency(amount),
      occurredAt,
      source,
      description: description?.trim() || undefined,
      isRecurring: isRecurring,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    });

    return { success: true, replayed: false, insertedId };
  },
});

// export const updateIncome = new ValidatedMethod({
//   name: 'income.update',
//   validate: updateIncomeSchema.validator(),

//   async run({ idempotencyKey, incomeId, changes }: UpdateIncomeInput) {
//     if (!this.userId) {
//       throw new Meteor.Error('not-authorized', 'You must be logged in to update income.');
//     }

//     const existing = await IncomeCollection.findOneAsync({
//       _id: incomeId,
//       userId: this.userId,
//       deletedAt: null,
//     });

//     if (!existing) {
//       throw new Meteor.Error('not-found', 'Income entry not found.');
//     }

//     const normalizedChanges: Record<string, unknown> = {
//       ...changes,
//       ...(changes.amount !== undefined ? { amount: roundCurrency(changes.amount) } : {}),
//       ...(changes.description !== undefined
//         ? { description: changes.description.trim() || undefined }
//         : {}),
//       idempotencyKey,
//       updatedAt: new Date(),
//     };

//     const updatedCount = await IncomeCollection.updateAsync(
//       { _id: incomeId, userId: this.userId, deletedAt: null },
//       { $set: normalizedChanges }
//     );

//     if (updatedCount === 0) {
//       throw new Meteor.Error('not-found', 'Income record could not be updated.');
//     }

//     return { success: true };
//   },
// });

// export const removeIncome = new ValidatedMethod({
//   name: 'income.remove',
//   validate: removeIncomeSchema.validator(),

//   async run({ incomeId }: RemoveIncomeInput) {
//     if (!this.userId) {
//       throw new Meteor.Error('not-authorized', 'You must be logged in before performing this action.');
//     }

//     const existingRecord = await IncomeCollection.findOneAsync({
//       _id: incomeId,
//       userId: this.userId,
//     });

//     if (!existingRecord) {
//       throw new Meteor.Error('not-found', 'Income record not found.');
//     }

//     if (existingRecord.deletedAt) {
//       return { success: true, alreadyRemoved: true };
//     }

//     const now = new Date();
//     await IncomeCollection.updateAsync(
//       { _id: incomeId, userId: this.userId },
//       { $set: { deletedAt: now, updatedAt: now } }
//     );

//     return { success: true, alreadyRemoved: false };
//   },
// });

if (Meteor.isServer) {
  DDPRateLimiter.addRule(
    { type: 'method', name: 'income.insert', userId: () => true },
    10,
    10_000
  );
  // DDPRateLimiter.addRule(
  //   { type: 'method', name: 'income.update', userId: () => true },
  //   15,
  //   10_000
  // );
  // DDPRateLimiter.addRule(
  //   { type: 'method', name: 'income.remove', userId: () => true },
  //   15,
  //   10_000
  // );
}