const express = require('express')

const authMiddleware=require('../middlewares/authMiddleware')
const notificationController=require('../controllers/notificationController')

const router=express.Router()

router.get('/my-notifications',authMiddleware,notificationController.getMyNotificationsController)

router.patch('/mark-all-read', authMiddleware, notificationController.markAllNotificationsAsReadController)
router.patch('/:id/read', authMiddleware, notificationController.markNotificationAsReadController)

router.delete('/delete-all', authMiddleware, notificationController.deleteAllNotificationsController)
router.delete('/:id', authMiddleware, notificationController.deleteNotificationController)

module.exports=router