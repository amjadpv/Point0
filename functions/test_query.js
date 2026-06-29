const admin = require('firebase-admin');

// Since we are in local dev, this uses default credentials (hopefully from 'firebase login')
admin.initializeApp({
    credential: admin.credential.applicationDefault(),
    projectId: "pos-saas-53c86"
});

const db = admin.firestore();

async function run() {
    try {
        const snap = await db.collection('stockTransactions').limit(5).get();
        if (snap.empty) {
            console.log("EMPTY COLLECTION");
        } else {
            console.log("FOUND DATA:");
            let count = 0;
            snap.forEach(doc => {
                console.log(doc.id, doc.data());
                count++;
            });
            console.log("Count:", count);
        }
    } catch (e) {
        console.log("ERROR:");
        console.error(e);
    }
}
run();
