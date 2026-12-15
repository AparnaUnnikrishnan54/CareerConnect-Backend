const interviewModel = require('../models/interviewModel')
const applicationModel = require('../models/applicationModel')
const jobModel = require('../models/jobModel')
const createNotification = require('../utils/createNotification')


//schedule an interview
//jobseeker side notification
exports.scheduleInterviewController = async (req, res) => {
    try {
        //only recruiters can schedule the interview
        if (req.user.role !== 'recruiter') {
            return res.status(403).json({ message: 'Only recruiters can schedule interviews' })
        }
        //get applicationId and validate it
        const { applicationId } = req.params
        if (!/^[0-9a-fA-F]{24}$/.test(applicationId)) {
            return res.status(400).json({ message: 'Invalid application ID' })
        }
        //extract interview details from reqbody
        const { scheduledAt, interviewMode, meetingLink, location, notes } = req.body
        //validate date
        const interviewDate = new Date(scheduledAt)
        if (!scheduledAt || Number.isNaN(interviewDate.getTime()) || interviewDate <= new Date()) {
            return res.status(400).json({ message: 'Interview date must be a valid future date' })
        }
        //validate mode
        if (!['Online', 'In-person'].includes(interviewMode)) {
            return res.status(400).json({ message: 'Interview mode must be Online or In-person' })
        }
        //validate meeting link
        if (interviewMode === 'Online') {
            if (!meetingLink) {
                return res.status(400).json({ message: 'Meeting link is required for online interviews' })
            }
            try {
                const url = new URL(meetingLink)
                if (!['http:', 'https:'].includes(url.protocol)) {
                    return res.status(400).json({ message: 'Meeting link must be a valid HTTP or HTTPS URL' })
                }
            } catch (error) {
                return res.status(400).json({ message: 'Meeting link must be a valid URL' })
            }
        }
        //validate location
        if (interviewMode === 'In-person') {
            if (!location) {
                return res.status(400).json({ message: 'Location is required for in-person interviews' })
            }
        }
        //find the application , populate associated job
        const application = await applicationModel.findById(applicationId).populate('job', 'postedBy title companyName')
        if (!application) {
            return res.status(404).json({ message: 'Application not found' })
        }
        //ensure job exists
        if (!application.job) {
            return res.status(404).json({
                message: 'Associated job not found'
            })
        }
        //check if the recruiter owns the job
        if (application.job.postedBy.toString() !== req.user.userId) {
            return res.status(403).json({
                message: 'You are not authorized to schedule an interview for this application'
            })
        }
        //Only shortlisted or interview-stage applications are allowed
        if (!['Shortlisted', 'Interview'].includes(application.status)) {
            return res.status(400).json({
                message: 'Interview can only be scheduled for shortlisted or interview-stage applications'
            })
        }
        //create interview
        const interview = await interviewModel.create({
            application: application._id,
            scheduledBy: req.user.userId,
            scheduledAt: interviewDate,
            interviewMode,
            meetingLink: interviewMode === 'Online' ? meetingLink.trim() : null,
            location: interviewMode === 'In-person' ? location.trim() : null,
            notes: notes || ''
        })
        //// Change application status to Interview if currently Shortlisted
        if (application.status === 'Shortlisted') {
            application.status = 'Interview'
            application.statusHistory.push({ status: 'Interview', changedAt: new Date() })
            await application.save()
        }
        // Notify job seeker about the scheduled interview
        // Notify job seeker about the scheduled interview
        await createNotification(
            application.applicant,
            `An interview has been scheduled for ${application.job.title} at ${application.job.companyName} on ${interviewDate.toLocaleString()}. Please accept or decline the interview invitation.`,
            'interview',
            interview._id,
            `/user-dashboard/interviews?interviewId=${interview._id}`
        )

        //send response
        return res.status(201).json({
            message: 'Interview scheduled successfully',
            interview
        })

    } catch (error) {
        console.error('Schedule interview error:', error)
        return res.status(500).json({
            message: 'Internal server error',
            error: error.message
        })
    }
}

// Get interviews scheduled by the logged-in recruiter
exports.getRecruiterInterviewsController = async (req, res) => {
    try {
        // Only recruiters can view their interviews
        if (req.user.role !== 'recruiter') {
            return res.status(403).json({ message: 'Only recruiters can view interviews' })
        }
        // Fetches all jobs owned by that recruiter
        const recruiterJobs = await jobModel.find({ postedBy: req.user.userId }).select('_id')
        const jobIds = recruiterJobs.map(job => job._id)
        // Finds the applications submitted to those jobs
        const applications = await applicationModel.find({ job: { $in: jobIds } }).select('_id')
        const applicationIds = applications.map(application => application._id)
        // Fetches interviews linked to those applications
        const interviews = await interviewModel.find({ application: { $in: applicationIds } }).populate({
            path: 'application',
            select: 'status',
            populate: [
                {
                    path: 'applicant',
                    select: 'username email phone profileImage'
                },
                {
                    path: 'job',
                    select: 'title companyName location'
                }
            ]
        }).sort({ scheduledAt: 1 }) //Sorts interviews by scheduled date, earliest first.

        return res.status(200).json({
            message: 'Recruiter interviews fetched successfully',
            count: interviews.length,
            interviews
        })

    } catch (error) {
        console.error('Get recruiter interviews error:', error)

        return res.status(500).json({
            message: 'Internal server error',
            error: error.message
        })
    }
}

// Get interviews for the logged-in job seeker
exports.getJobSeekerInterviewsController = async (req, res) => {
    try {
        //only job seekers can view theie interviews
        if (req.user.role !== 'jobSeeker') {
            return res.status(403).json({ message: 'Only job seekers can view their inerviews' })
        }
        //find applications submitted by tis job seeker
        const applications = await applicationModel.find({ applicant: req.user.userId }).select('_id')
        const applicationIds = applications.map(application => application._id)
        //find intrviews linked to those applications
        const interviews = await interviewModel.find({ application: { $in: applicationIds } })
            .populate({
                path: 'application',
                populate: [
                    {
                        path: 'job', select: 'title companyName location'
                    },
                    {
                        path: 'applicant', select: 'username email'
                    }
                ]
            }).populate('scheduledBy', 'username email').sort({ scheduledAt: 1 })
        return res.status(200).json({
            message: 'Job seeker interviews fetched successfully',
            count: interviews.length,
            interviews
        })
    } catch (error) {
        console.error('Get job seeker interviews error:', error)

        return res.status(500).json({
            message: 'Internal server error',
            error: error.message
        })
    }
}

// Reschedule an interview
//jobseeker side notification
exports.rescheduleInterviewController = async (req, res) => {
    try {
        // Only recruiters can reschedule interviews
        if (req.user.role !== 'recruiter') {
            return res.status(403).json({ message: 'Only recruiters can reschedule interviews' })
        }
        const { id } = req.params
        //validate interview id
        if (!/^[0-9a-fA-F]{24}$/.test(id)) {
            return res.status(400).json({ message: 'Invalid interview ID' })
        }
        const { scheduledAt, interviewMode, meetingLink, location, notes } = req.body
        //find the interview and populate job owner
        const interview = await interviewModel.findById(id).populate({
            path: 'application',
            populate: { path: 'job', select: 'postedBy title companyName' }
        })
        if (!interview) {
            return res.status(404).json({ message: 'Interview not found' })
        }

        // Ensure application and job exist
        if (!interview.application || !interview.application.job) {
            return res.status(404).json({ message: 'Associated application or job not found' })
        }

        // Verifies that the recruiter owns the job
        if (interview.application.job.postedBy.toString() !== req.user.userId) {
            return res.status(403).json({ message: 'You are not authorized to reschedule this interview' })
        }

        // Only scheduled interviews can be rescheduled (Prevents rescheduling cancelled or completed interviews.)
        if (interview.status !== 'Scheduled') {
            return res.status(400).json({ message: 'Only scheduled interviews can be rescheduled' })
        }
        //Updates the date/time if provided and validates it.
        if (scheduledAt !== undefined) {
            const newDate = new Date(scheduledAt)
            if (!scheduledAt || Number.isNaN(newDate.getTime()) || newDate <= new Date()) {
                return res.status(400).json({ message: 'Interview date must be a valid future date' })
            }
            interview.scheduledAt = newDate
        }
        //Updates interview mode, meeting link, location and notes if provided
        if (interviewMode !== undefined) {
            if (!['Online', 'In-person'].includes(interviewMode)) {
                return res.status(400).json({ message: 'Interview mode must be Online or In-person' })
            }
            interview.interviewMode = interviewMode
        }
        if (meetingLink !== undefined) {
            interview.meetingLink = meetingLink
        }
        if (location !== undefined) {
            interview.location = location
        }
        if (notes !== undefined) {
            interview.notes = notes
        }
        //Ensures the final interview details are valid for the selected mode
        if (interview.interviewMode === 'Online') {
            if (!interview.meetingLink) {
                return res.status(400).json({ message: 'Meeting link is required for online interviews' })
            }
            try {
                const url = new URL(interview.meetingLink)
                if (!['http:', 'https:'].includes(url.protocol)) {
                    return res.status(400).json({ message: 'Meeting link must be a valid HTTP or HTTPS URL' })
                }
            } catch (error) {
                return res.status(400).json({ message: 'Meeting link must be a valid URL' })
            }
            //clear location for online interviews
            interview.location = null
        }

        if (interview.interviewMode === 'In-person') {
            if (!interview.location) {
                return res.status(400).json({ message: 'Location is required for offline interviews' })
            }

            //clear meetinglink for offline interviews
            interview.meetingLink = null
        }

        await interview.save()

        // Notify job seeker about the rescheduled interview
        await createNotification(
            interview.application.applicant,
            `Your interview for ${interview.application.job.title} at ${interview.application.job.companyName} has been rescheduled to ${interview.scheduledAt.toLocaleString()}.`,
            'interview',
            interview._id,
            `/user-dashboard/interviews?interviewId=${interview._id}`
        )

        return res.status(200).json({
            message: 'Interview rescheduled successfully',
            interview
        })

    } catch (error) {
        console.error('Reschedule interview error:', error)
        return res.status(500).json({
            message: 'Internal server error',
            error: error.message
        })

    }
}

// Cancel an interview
//jobseeker side notification
exports.cancelInterviewController = async (req, res) => {
    try {
        // Only recruiters can cancel interviews
        if (req.user.role !== 'recruiter') {
            return res.status(403).json({ message: 'Only recruiters can cancel interviews' })
        }

        const { id } = req.params
        // Validate interview ID
        if (!/^[0-9a-fA-F]{24}$/.test(id)) {
            return res.status(400).json({ message: 'Invalid interview ID' })
        }

        // Find interview and associated job
        const interview = await interviewModel.findById(id).populate({
            path: 'application',
            populate: {
                path: 'job',
                select: 'postedBy title companyName'
            }
        })
        if (!interview) {
            return res.status(404).json({ message: 'Interview not found' })
        }
        // Check associated application and job
        if (!interview.application || !interview.application.job) {
            return res.status(404).json({ message: 'Associated application or job not found' })
        }

        // Verify recruiter owns the job
        if (interview.application.job.postedBy.toString() !== req.user.userId) {
            return res.status(403).json({ message: 'You are not authorized to cancel this interview' })
        }
        // Only scheduled interviews can be cancelled
        if (interview.status !== 'Scheduled') {
            return res.status(400).json({ message: `Cannot cancel an interview with status ${interview.status}` })
        }

        // Change interview status instead of deleting
        interview.status = 'Cancelled'

        await interview.save()

        // Notify job seeker about interview cancellation
        await createNotification(
            interview.application.applicant,
            `Your interview for ${interview.application.job.title} at ${interview.application.job.companyName} has been cancelled.`,
            'interview',
            interview._id,
            `/user-dashboard/interviews?interviewId=${interview._id}`
        )

        return res.status(200).json({
            message: 'Interview cancelled successfully',
            interview
        })
    } catch (error) {
        console.error('Cancel interview error:', error)
        return res.status(500).json({
            message: 'Internal server error',
            error: error.message
        })
    }
}

// Mark an interview as completed
exports.completeInterviewController = async (req, res) => {
    try {
        //only recruiters can complete  interviews
        if (req.user.role !== 'recruiter') {
            return res.status(403).json({ message: 'only recruiters can mark interviews as completed' })
        }
        const { id } = req.params
        //validate interview id
        if (!/^[0-9a-fA-F]{24}$/.test(id)) {
            return res.status(400).json({ message: 'invalid interview ID' })
        }
        //find the interview and associated job
        const interview = await interviewModel.findById(id).populate({
            path: 'application',
            populate: {
                path: 'job',
                select: 'postedBy'
            }
        })
        if (!interview) {
            return res.status(404).json({ message: 'Interview not found' })
        }
        if (!interview.application || !interview.application.job) {
            return res.status(404).json({ message: 'Associated application or job not found' })
        }
        //check ownership
        if (interview.application.job.postedBy.toString() !== req.user.userId) {
            return res.status(403).json({ message: 'You are not authorized to update this interview ' })
        }
        //only scheduled interviews can be completed
        if (interview.status !== 'Scheduled') {
            return res.status(400).json({ message: `Cannot complete an interview with status ${interview.status}` })
        }
        interview.status = 'Completed'
        await interview.save()
        return res.status(200).json({
            message: 'Interview marked as completed successfully',
            interview
        })

    } catch (error) {
        console.error('Complete interview error:', error)
        return res.status(500).json({
            message: 'Internal server error',
            error: error.message
        })
    }
}


// Job seeker accepts or declines an interview
//notification to recruiter
exports.respondToInterviewController = async (req, res) => {
    try {
        const { id } = req.params
        const { confirmationStatus } = req.body
        //validate interview id
        if (!id.match(/^[0-9a-fA-F]{24}$/)) {
            return res.status(400).json({ message: 'Invalid interview ID' })
        }
        if (req.user.role !== 'jobSeeker') {
            return res.status(403).json({
                message: 'Only job seekers can respond to interviews'
            })
        }
        //validate response
        if (!['Accepted', 'Declined'].includes(confirmationStatus)) {
            return res.status(400).json({ message: 'Confirmation status must be Accepted or Declined' })
        }
        //find interview and populate its application
        const interview = await interviewModel.findById(id).populate({
            path: 'application',
            select: 'applicant job',
            populate: [
                {
                    path: 'applicant',
                    select: 'username'
                },
                {
                    path: 'job',
                    select: 'postedBy title'
                }
            ]
        })
        if (!interview) {
            return res.status(404).json({ message: 'Interview not found' })
        }
        // Check whether this interview belongs to the logged-in job seeker
        if (
            !interview.application ||
            !interview.application.applicant ||
            interview.application.applicant._id.toString() !== req.user.userId
        ) {
            return res.status(403).json({
                message: 'You are not authorized to respond to this interview'
            })
        }
        //only scheduled interviews can be accepted or declined
        if (interview.status !== 'Scheduled') {
            return res.status(400).json({ message: 'You can only respond to scheduled interviews' })
        }
        //Prevent changing an already submitted response
        if (interview.confirmationStatus !== 'Pending') {
            return res.status(400).json({
                message: 'You have already responded to this interview'
            })
        }

        interview.confirmationStatus = confirmationStatus
        interview.respondedAt = new Date()
        await interview.save()

        // Notify recruiter about the candidate's response
        await createNotification(
            interview.application.job.postedBy,
            `${interview.application.applicant.username} has ${confirmationStatus.toLowerCase()} the interview invitation for ${interview.application.job.title}.`,
            'interview',
            interview._id,
            `/recruiter-dashboard/interview?interviewId=${interview._id}`
        )

        res.status(200).json({
            message: `Interview ${confirmationStatus.toLowerCase()} successfully`,
            interview
        })

    } catch (error) {
        res.status(500).json({
            message: 'Server error',
            error: error.message
        })
    }
}
