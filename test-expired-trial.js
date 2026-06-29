// Test script to set trial as expired
// Run with: node test-expired-trial.js YOUR_ORG_ID

const admin = require('firebase-admin');
const serviceAccount = require('./serviceAccountKey.json'); // You'll need to download this from Firebase

admin.initializeApp({
    credential: admin.credential.cert(serviceAccount)
});

const db = admin.firestore();

async function setTrialExpired(orgId) {
    try {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);

        await db.collection('organizations').doc(orgId).update({
            trialEndDate: admin.firestore.Timestamp.fromDate(yesterday)
        });

        console.log('✅ Trial set to expired (ended yesterday)');
        console.log('Organization ID:', orgId);
        console.log('Trial End Date:', yesterday.toISOString());
    } catch (error) {
        console.error('❌ Error:', error.message);
    } finally {
        process.exit();
    }
}

const orgId = process.argv[2];
if (!orgId) {
    console.error('Usage: node test-expired-trial.js YOUR_ORG_ID');
    process.exit(1);
}

setTrialExpired(orgId);
