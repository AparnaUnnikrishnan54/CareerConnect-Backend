const mongoose = require('mongoose')
const applicationSchema = new mongoose.Schema({
    job: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Job',
        required: true
    },
    applicant: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    coverLetter: {
        type: String,
        trim: true
    },
    resumeSnapshot: {
        type: String,
        required: true
    },
    status: {
        type: String,
        enum: ['Applied', 'Shortlisted', 'Interview', 'Rejected', 'Hired', 'Withdrawn'],
        default: 'Applied'
    },
    statusHistory: [
        {
            status: {
                type: String,
                enum: ['Applied', 'Shortlisted', 'Interview', 'Rejected', 'Hired', 'Withdrawn'],
                required:true
            },
            changedAt:{
                type:Date,
                default:Date.now
            }
        }
    ]
}, { timestamps: true })

applicationSchema.index({ job: 1, applicant: 1 }, { unique: true })

const applicationModel = mongoose.model('Application', applicationSchema)
module.exports = applicationModel