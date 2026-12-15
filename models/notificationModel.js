const mongoose = require('mongoose')

const notificationSchema = new mongoose.Schema({
    recipient: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    message: {
        type: String,
        required: true,
        trim: true
    },
    type: {
        type: String,
        enum: ['application','applicationStatus','interview','job','recruiter','system'],
        required: true
    },
    relatedId: {
        type: mongoose.Schema.Types.ObjectId,
        default: null
    },
    link: {
    type: String,
    default: ''
},
    isRead: {
        type: Boolean,
        default: false
    }
}, { timestamps: true })

const notificationModel=mongoose.model('Notification',notificationSchema)
module.exports=notificationModel