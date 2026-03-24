const admin = require('firebase-admin');
require('dotenv').config();

// In a real environment, the service account JSON would be used
// For now, we initialize with env variables or a dummy config
if (process.env.FIREBASE_PROJECT_ID) {
    try {
        admin.initializeApp({
            credential: admin.credential.cert({
                projectId: process.env.FIREBASE_PROJECT_ID,
                clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
                privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
            }),
        });
    } catch (error) {
        console.warn('Firebase initialization skipped or failed:', error.message);
    }
}

const NOTIFICATION_TEMPLATES = {
    C1: (name) => `🚍 ${name} a été récupéré par le bus scolaire.`,
    C2: null, // Silent or combined with C1
    C3: (name) => `🏫 ${name} est bien arrivé dans l'enceinte de l'école.`,
    C3_PARENT_DROP: (name) => `🏫 ${name} est arrivé à l'école (Déposé par parent).`,
    C4: (name) => `👋 ${name} a quitté l'école.`,
    C5: (name) => `🚌 ${name} descend du bus - Proche de la maison.`,
    C6: (name) => `✅ ${name} est bien rentré à la maison.`,
};

/**
 * Send a push notification to parents
 * @param {string} childName
 * @param {string} scanType
 * @param {string} notes
 * @param {string} pushToken - From Core DB
 * @param {string} timeStatus - ON_TIME, LATE, EARLY_LEAVE
 */
exports.sendPushNotification = async (childName, scanType, notes, pushToken, timeStatus = 'ON_TIME') => {
    if (!pushToken) return;

    let templateKey = scanType;
    if (scanType === 'C3' && notes === 'DEPOSE_PARENT') {
        templateKey = 'C3_PARENT_DROP';
    }

    let messageText = NOTIFICATION_TEMPLATES[templateKey]?.(childName);
    if (!messageText) return;

    // Add time status prefix
    if (timeStatus === 'LATE') {
        messageText = `⚠️ [RETARD] ${messageText}`;
    } else if (timeStatus === 'EARLY_LEAVE') {
        messageText = `⚠️ [DÉPART ANTICIPÉ] ${messageText}`;
    }

    const payload = {
        notification: {
            title: 'Suivi KidySafe',
            body: messageText,
        },
        data: {
            child_name: childName,
            event: scanType,
            time_status: timeStatus,
            click_action: 'FLUTTER_NOTIFICATION_CLICK',
        },
        token: pushToken,
    };

    try {
        // console.log(`Sending Push: ${messageText} to ${pushToken}`);
        // await admin.messaging().send(payload);
        return true;
    } catch (error) {
        console.error('Push Notification Error:', error);
        return false;
    }
};
