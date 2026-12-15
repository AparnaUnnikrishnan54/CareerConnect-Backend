const mongoose = require('mongoose')
const applicationModel = require('../models/applicationModel')
const jobModel = require('../models/jobModel')
const userModel = require('../models/userModel')
const path = require('path')
const fs = require('fs')
const createNotification = require('../utils/createNotification')


exports.applyForJobController = async (req, res) => {
    try {
        const { jobId } = req.params
        const { coverLetter } = req.body
        //validate job id
        if (!jobId || !/^[0-9a-fA-F]{24}$/.test(jobId)) {
            return res.status(400).json({ message: 'Invalid job ID' })
        }
        //only job seekers can apply
        if (req.user.role !== 'jobSeeker') {
            return res.status(403).json({ message: 'Only job seekers can apply for jobs' })
        }
        //validate cover letter
        if (coverLetter !== undefined && typeof coverLetter !== 'string') {
            return res.status(400).json({ message: 'Cover letter must be a string' })
        }
        //find job
        const job = await jobModel.findOne({
            _id: jobId,
            moderationStatus: 'published',
            isActive: true,
            applicationDeadline: { $gte: new Date() }
        })
        if (!job) {
            return res.status(400).json({ message: 'Job not found or no longer accepting applications' })
        }
        //find applicant
        const user = await userModel.findById(req.user.userId)
        if (!user) {
            return res.status(404).json({ message: 'User not found' })
        }
        //applicant must have a resume
        if (!user.resume) {
            return res.status(400).json({ message: 'Please upload a resume to your profile before applying' })
        }
        //check whether the user already applied
        const existingApplication = await applicationModel.findOne({
            job: jobId,
            applicant: req.user.userId
        })
        if (existingApplication) {
            return res.status(400).json({ message: 'You have already applied for this job' })
        }
        //create application
        const application = await applicationModel.create({
            job: jobId,
            applicant: req.user.userId,
            resumeSnapshot: user.resume,
            coverLetter: coverLetter?.trim() || '',
            status: 'Applied',
            statusHistory: [{
                status: 'Applied',
                changedAt: new Date()
            }]
        })
        // Notify the recruiter about the new application
        await createNotification(
            job.postedBy,
            `A new candidate has applied for ${job.title}.`,
            'application',
            application._id,
            `/recruiter-dashboard/applicants?jobId=${job._id}&applicationId=${application._id}`
        )


        res.status(201).json({
            message: 'Application submitted successfully',
            application
        })

    } catch (error) {
        // Handles duplicate applications even in concurrent requests
        if (error.code === 11000) {
            return res.status(409).json({ message: 'You have already applied for this job' })
        }

        res.status(500).json({ message: 'Server error', error: error.message })
    }
}

exports.getMyApplicationsController = async (req, res) => {
    try {
        //only job seekers can view their application
        if (req.user.role !== 'jobSeeker') {
            return res.status(403).json({ message: 'Only job seekers can view their applications' })
        }
        const applications = await applicationModel.find({
            applicant: req.user.userId
        }).populate('job', 'title companyName location jobType workMode salaryMin salaryMax')
            .sort({ createdAt: -1 })

        res.status(200).json({
            message: 'Applications fetched successfully',
            count: applications.length,
            applications
        })

    } catch (error) {
        res.status(500).json({
            message: 'Server error',
            error: error.message
        })
    }
}

exports.getSingleApplicationController = async (req, res) => {
    try {
        //only job seekers can view their application
        if (req.user.role !== 'jobSeeker') {
            return res.status(403).json({ message: 'Only job seekers can view their applications' })
        }
        const { id } = req.params

        //validate application id
        if (!id || !/^[0-9a-fA-F]{24}$/.test(id)) {
            return res.status(400).json({ message: 'Invalid application ID' })
        }

        const application = await applicationModel.findOne({
            _id: id,
            applicant: req.user.userId
        }).populate('job', 'title companyName location jobType workMode salaryMin salaryMax description requirements skills applicationDeadline')
            .populate('applicant', 'username email phone')

        if (!application) {
            return res.status(404).json({ message: 'Application not found' })
        }

        res.status(200).json({
            message: 'Application fetched successfully',
            application
        })

    } catch (error) {
        res.status(500).json({
            message: 'Server error',
            error: error.message
        })
    }
}

exports.withdrawApplicationController = async (req, res) => {
    try {
        //only job seekers can withdraw their application
        if (req.user.role !== 'jobSeeker') {
            return res.status(403).json({ message: 'Only job seekers can withdraw applications' })
        }
        const { id } = req.params

        //validate application id
        if (!id || !/^[0-9a-fA-F]{24}$/.test(id)) {
            return res.status(400).json({ message: 'Invalid application ID' })
        }

        const application = await applicationModel.findOne({
            _id: id,
            applicant: req.user.userId
        })

        if (!application) {
            return res.status(404).json({ message: 'Application not found' })
        }

        if (application.status === 'Withdrawn') {
            return res.status(400).json({ message: 'Application has already been withdrawn' })
        }
        if (['Rejected', 'Hired'].includes(application.status)) {
            return res.status(400).json({ message: `Cannot withdraw an application with status ${application.status}` })
        }
        application.status = 'Withdrawn'
        await application.save()
        res.status(200).json({
            message: 'Application withdrawn successfully',
            application
        })

    } catch (error) {
        res.status(500).json({
            message: 'Server error',
            error: error.message
        })
    }
}

exports.getJobApplicantsController = async (req, res) => {
    try {
        // Only recruiters can view applicants
        if (req.user.role !== 'recruiter') {
            return res.status(403).json({ message: 'Only recruiters can view job applicants' })
        }
        const { jobId } = req.params
        //validate job id
        if (!jobId || !/^[0-9a-fA-F]{24}$/.test(jobId)) {
            return res.status(400).json({ message: 'Invalid job ID' })
        }
        // Find the job and check ownership
        const job = await jobModel.findOne({
            _id: jobId,
            postedBy: req.user.userId
        })

        if (!job) {
            return res.status(404).json({ message: 'Job not found' })
        }
        // Fetch applicants for this job
        const applications = await applicationModel.find({
            job: jobId
        })
            .populate(
                'applicant',
                'username email phone profileImage bio location skills experienceLevel preferredJobRole education'
            )
            .sort({ createdAt: -1 })

        res.status(200).json({
            message: 'Applicants fetched successfully',
            count: applications.length,
            applications
        })

    } catch (error) {
        res.status(500).json({
            message: 'Server error',
            error: error.message
        })
    }
}

exports.downloadApplicationResumeController = async (req, res) => {
    try {
        // Only recruiters can view applicants
        if (req.user.role !== 'recruiter') {
            return res.status(403).json({ message: 'Only recruiters can download applicant resumes' })
        }
        const { id } = req.params
        //validate application id
        if (!id || !/^[0-9a-fA-F]{24}$/.test(id)) {
            return res.status(400).json({ message: 'Invalid application ID' })
        }
        //find the application and its job
        const application = await applicationModel.findById(id).populate('job', 'postedBy')
        if (!application || !application.job) {
            return res.status(404).json({ message: 'Application not found' })
        }
        //check whethwr recruiter owns this job
        if (application.job.postedBy.toString() !== req.user.userId) {
            return res.status(403).json({ message: 'You are not authorized to download this resume' })
        }
        if (!application.resumeSnapshot) {
            return res.status(404).json({ message: 'Resume not found' })
        }
        //extract the filename from the saved resume path
        const filename = path.basename(application.resumeSnapshot)
        //construct the actual file path
        const filePath = path.join(__dirname, '..', 'uploads', 'resumes', filename)
        //check if the fiel exists
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({ message: 'Resume not found' })
        }
        //send the file as download
        res.download(filePath, filename)
    } catch (error) {
        res.status(500).json({
            message: 'Server error',
            error: error.message
        })
    }
}

//have notification
exports.updateApplicationStatusController = async (req, res) => {
    try {
        // Only recruiters can update application status
        if (req.user.role !== 'recruiter') {
            return res.status(403).json({ message: 'Only recruiters can update application status' })
        }
        const { id } = req.params
        const { status } = req.body

        //validate application id
        if (!id || !/^[0-9a-fA-F]{24}$/.test(id)) {
            return res.status(400).json({ message: 'Invalid application ID' })
        }
        //validate status
        const allowedStatuses = ['Shortlisted', 'Interview', 'Rejected', 'Hired']
        if (!allowedStatuses.includes(status)) {
            return res.status(400).json({ message: 'Invalid application status' })
        }

        //find the application and its associated job
        const application = await applicationModel.findById(id).populate('job', 'postedBy title companyName')
        if (!application || !application.job) {
            return res.status(404).json({ message: 'Application not found' })
        }
        //check whethwr recruiter owns this job
        if (application.job.postedBy.toString() !== req.user.userId) {
            return res.status(403).json({ message: 'You are not authorized to update this application' })
        }
        //prevent updating withdrawn applicatiions
        if (application.status === 'Withdrawn') {
            return res.status(400).json({ message: 'Cannot update a withdrawn application' })
        }
        //update current status
        application.status = status
        //add the new status to history
        application.statusHistory.push({
            status,
            changedAt: new Date()
        })

        await application.save()

       // Notify the job seeker about the application status update
await createNotification(
    application.applicant,
    `Your application for ${application.job.title} at ${application.job.companyName} has been updated to ${status}.`,
    'applicationStatus',
    application._id
)

        res.status(200).json({
            message: 'Application status updated successfully',
            application
        })
    } catch (error) {
        res.status(500).json({
            message: 'Server error',
            error: error.message
        })
    }
}