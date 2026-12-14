/**
 * Verifies the live vocabulary collection after seeding.
 *
 * Usage: npx tsx --env-file=.env.local scripts/verify-vocabulary.ts
 */
import mongoose from 'mongoose';

async function main(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI is not set.');
    process.exit(1);
  }

  await mongoose.connect(uri, { dbName: process.env.MONGODB_DB_NAME });

  const collection = mongoose.connection.collection('vocabularies');

  const activeTotal = await collection.countDocuments({ active: true });
  const allTotal = await collection.countDocuments({});

  const byLevel = await collection
    .aggregate([
      { $match: { active: true } },
      { $group: { _id: '$level', count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ])
    .toArray();

  const topicsByLevel = await collection
    .aggregate([
      { $match: { active: true } },
      {
        $group: {
          _id: { level: '$level', topic: '$topic' },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.level': 1, '_id.topic': 1 } },
    ])
    .toArray();

  const germanRows = await collection
    .aggregate([
      { $match: { active: true } },
      {
        $group: {
          _id: { level: '$level', german: { $toLower: '$german' } },
          count: { $sum: 1 },
        },
      },
      { $match: { count: { $gt: 1 } } },
    ])
    .toArray();

  const banglaRows = await collection
    .aggregate([
      { $match: { active: true } },
      {
        $group: { _id: { level: '$level', bangla: '$bangla' }, count: { $sum: 1 } },
      },
      { $match: { count: { $gt: 1 } } },
    ])
    .toArray();

  const pairRows = await collection
    .aggregate([
      { $match: { active: true } },
      {
        $group: {
          _id: { bangla: '$bangla', german: '$german' },
          count: { $sum: 1 },
        },
      },
      { $match: { count: { $gt: 1 } } },
    ])
    .toArray();

  console.log(`active records:  ${activeTotal}`);
  console.log(`all records:     ${allTotal}`);
  console.log(
    'per level:      ',
    byLevel.map((r) => `${r._id} ${r.count}`).join(' · '),
  );

  for (const level of ['A1', 'A2', 'B1']) {
    const topics = topicsByLevel.filter((r) => r._id.level === level);
    console.log(`${level} topics: ${topics.length}`);
    for (const topic of topics) {
      console.log(`  ${topic._id.topic}: ${topic.count}`);
    }
  }

  console.log(`duplicate German inside a level: ${germanRows.length}`);
  console.log(`duplicate Bangla inside a level: ${banglaRows.length}`);
  console.log(`duplicate (bangla, german) pair: ${pairRows.length}`);

  await mongoose.disconnect();
}

main().catch((error) => {
  console.error('Verification failed:', error);
  process.exit(1);
});
