const mongoose = require('mongoose')
const jobSchema=new mongoose.Schema({
    title:{
        type: String,
        required: true,
        trim: true
    },
    companyName:{
        type: String,
        required: true,
        trim: true
    },
    description:{
        type: String,
        required: true
    },
    responsibilities: {
        type: [String],
        required: true
    },
    requirements: {
        type: [String],
        required: true
    },
    skills:{
        type: [String],
        required: true
    },
    jobType:{
        type: String,
        enum:['Full-time', 'Part-time', 'Internship', 'Contract'],
        required: true
    },
    workMode:{
        type: String,
        enum: ['On-site', 'Remote', 'Hybrid'],
        required: true
    },
    location:{
        type: String,
        required: true,
        trim: true
    },
    salaryMin:{
        type: Number,
        min: 0,
        default: null
    },
    salaryMax:{
        type: Number,
        min: 0,
        default: null
    },
    experienceLevel:{
        type: String,
        enum: ['Fresher', 'Entry-level', 'Mid-level', 'Senior-level'],
        required: true
    },
    applicationDeadline:{
        type: Date,
        required: true
    },
    postedBy:{ //MongoDB ID of the recruiter who created the job
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    moderationStatus:{ //Admin review status of the job
        type: String,
        enum: ['published', 'rejected'],
        default: 'published'
    },
    isActive:{
        type: Boolean,
        default: true
    }
},{timestamps:true})

const jobModel=mongoose.model('Job',jobSchema)
module.exports=jobModel
