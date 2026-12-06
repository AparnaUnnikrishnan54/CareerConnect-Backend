const { application } = require('express')
const mongoose=require('mongoose')

const interviewSchema=new mongoose.Schema({
    application:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'Application',
        required:true
    },
    scheduledBy:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'User',
        required:true
    },
    scheduledAt:{
        type:Date,
        required:true
    },
    interviewMode:{
        type:String,
        enum:['Online', 'In-person'],
        required:true
    },
    meetingLink: {
        type: String,
        trim: true,
        default: null
    },
    location: {
        type: String,
        trim: true,
        default: null
    },
    notes: {
        type: String,
        trim: true,
        default: ''
    },
    status: {
        type: String,
        enum: ['Scheduled', 'Cancelled', 'Completed'],
        default: 'Scheduled'
    },
    confirmationStatus: { //confirmation from job seeker side
    type: String,
    enum: ['Pending', 'Accepted', 'Declined'],
    default: 'Pending'
},
respondedAt: { //to track job seeker response
    type: Date,
    default: null
}
},{timestamps:true})

const interviewModel=mongoose.model('Interview',interviewSchema)
module.exports=interviewModel