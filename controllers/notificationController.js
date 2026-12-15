const notificationModel=require('../models/notificationModel')

// Get notifications for the logged-in user
exports.getMyNotificationsController= async (req, res) =>{
    try {
        // Fetch only notifications belonging to the logged-in user
        const notifications=await notificationModel.find({recipient:req.user.userId}).sort({ createdAt: -1 })
        //count unread notifications
        const unreadCount=await notificationModel.countDocuments({
            recipient:req.user.userId,
            isRead:false
        })
        return res.status(200).json({
            message: 'Notifications fetched successfully',
            count: notifications.length,
            unreadCount,
            notifications
        })
    } catch (error) {
        return res.status(500).json({
            message: 'Failed to fetch notifications',
            error: error.message
        })
    }
}

// Mark a single notification as read
exports.markNotificationAsReadController = async (req, res) => {
    try {
        const { id } = req.params
        // Validate notification ID
        if (!id.match(/^[0-9a-fA-F]{24}$/)) {
            return res.status(400).json({message: 'Invalid notification ID'})
        }

        // Find and update only the notification belonging to this user
        const notification=await notificationModel.findOneAndUpdate(
            { _id:id, recipient:req.user.userId},
            {isRead:true},
            { returnDocument: 'after' }
        )
        if (!notification) {
            return res.status(404).json({
                message: 'Notification not found'
            })
        }

        return res.status(200).json({
            message: 'Notification marked as read',
            notification
        })
    }
    catch(error){
return res.status(500).json({
            message: 'Failed to mark notification as read',
            error: error.message
        })
    }
}

// Mark all notifications as read
exports.markAllNotificationsAsReadController = async (req, res) => {
    try {
        // Update all unread notifications belonging to the logged-in user
        const result = await notificationModel.updateMany(
            {
                recipient: req.user.userId,
                isRead: false
            },
            {isRead: true }
        )

        return res.status(200).json({
            message: 'All notifications marked as read',
            modifiedCount: result.modifiedCount
        })

    } catch (error) {
        return res.status(500).json({
            message: 'Failed to mark all notifications as read',
            error: error.message
        })
    }
}

// Delete a single notification
exports.deleteNotificationController = async (req, res) => {
    try {
        const { id } = req.params

        // Validate notification ID
        if (!id.match(/^[0-9a-fA-F]{24}$/)) {
            return res.status(400).json({
                message: 'Invalid notification ID'
            })
        }

        // Delete only the notification belonging to the logged-in user
        const notification = await notificationModel.findOneAndDelete({
            _id: id,
            recipient: req.user.userId
        })

        // Notification not found or does not belong to this user
        if (!notification) {
            return res.status(404).json({
                message: 'Notification not found'
            })
        }

        return res.status(200).json({
            message: 'Notification deleted successfully'
        })

    } catch (error) {
        return res.status(500).json({
            message: 'Failed to delete notification',
            error: error.message
        })
    }
}

// Delete all notifications for the logged-in user
exports.deleteAllNotificationsController = async (req, res) => {
    try {
        // Delete all notifications belonging to the logged-in user
        const result = await notificationModel.deleteMany({
            recipient: req.user.userId
        })

        return res.status(200).json({
            message: 'All notifications deleted successfully',
            deletedCount: result.deletedCount
        })

    } catch (error) {
        return res.status(500).json({
            message: 'Failed to delete all notifications',
            error: error.message
        })
    }
}