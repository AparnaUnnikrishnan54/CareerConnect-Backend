const notificationModel=require('../models/notificationModel')

// Reusable helper to create a notification
const createNotification = async (
    recipient,
    message,
    type,
    relatedId = null,
    link = ''
) => {
    try {
        const notification = await notificationModel.create({
            recipient,
            message,
            type,
            relatedId,
            link
        })
        return notification
    } catch (error) {
        console.error('Notification creation error:', error.message)
        return null
    }
}

module.exports = createNotification