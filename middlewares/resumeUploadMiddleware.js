
const multer = require('multer')
const crypto = require('crypto')
const path = require('path')
const fs = require('fs')

// Create an absolute path for the resume folder
const resumeUploadDir = path.join(__dirname, '..', 'uploads', 'resumes')

// Automatically create the folder if it doesn't exist
fs.mkdirSync(resumeUploadDir, { recursive: true })

const storage = multer.diskStorage({
    destination: (req, file, callback) => {
        callback(null, resumeUploadDir)
    },
    filename: (req, file, callback) => {
        const uniqueName = `${crypto.randomUUID()}${path.extname(file.originalname)}`
        callback(null, uniqueName)
    }
})

const fileFilter = (req, file, callback) => {
    if (file.mimetype === 'application/pdf') {
        callback(null, true)
    } else {
        callback(new Error('Only PDF resumes are allowed'))
    }
}

const resumeUpload = multer({
    storage,
    fileFilter,
    limits: { fileSize: 5 * 1024 * 1024 }
})

module.exports = resumeUpload
