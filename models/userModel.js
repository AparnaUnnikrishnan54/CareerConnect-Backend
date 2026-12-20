const mongoose = require('mongoose')

const userSchema = new mongoose.Schema({
    username: {
        type: String, required: true
    },
    email: {
        type: String, required: true, unique: true
    },
    password: {
    type: String,
    required: function () {
        return this.authProvider === 'local'
    }
},
authProvider: {
    type: String,
    enum: ['local', 'google'],
    default: 'local'
},
googleId: {
    type: String,
    unique: true,
    sparse: true
},
    role: {
        type: String,
        required: true,
        enum: ['jobSeeker', 'recruiter', 'admin']
    },
    phone: {
        type: String
    },
    bio: {
        type: String
    },
    profileImage: {
        type: String
    },
    recruiterStatus: {
        type: String,
        enum: ['pending', 'verified', 'rejected', 'suspended'],
        default: 'pending'
    },
    // Account status for job seekers
    accountStatus: {
        type: String,
        enum: ['active', 'suspended'],
        default: 'active'
    },
    resume: {
        type: String,
        default: null
    },
    location:{
        type: String,
        trim: true
    },
    skills:{
        type:[String],
        default:[]
    },
    experienceLevel: {
    type: String,
    enum: ['','Fresher', 'Less than 1 year', '1-3 years', '3-5 years', '5+ years'],
    default: ''
},
preferredJobRole: {
    type: String,
    trim: true
},
education: {
    degree: {
        type: String,
        trim: true
    },
    institution: {
        type: String,
        trim: true
    },
    graduationYear: {
        type: Number
    }
},



    companyName: {
        type: String
    },
    officialEmail: {
        type: String,
        trim: true
    },
    website: {
        type: String,
        trim: true
    },
    companyLocation: {
        type: String,
        trim: true
    },
    industry: {
        type: String,
        trim: true
    },
    companySize: {
        type: String,
        enum: ['1-10', '11-50', '51-200', '201-500', '501+']
    },
    companyDescription: {
        type: String
    },
    companyLogo: {
        type: String
    },
}, { timestamps: true })

const userModel = mongoose.model('User', userSchema)
module.exports = userModel