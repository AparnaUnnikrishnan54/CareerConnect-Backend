const savedJobModel=require('../models/savedJobModel')
const jobModel=require('../models/jobModel')

exports.saveJobController=async(req,res) =>{
    try {
        //only job seekers can save jobs
        if(req.user.role!=='jobSeeker'){
            return res.status(403).json({message: 'Only job seekers can save jobs'})
        }
        const {jobId}=req.params
        if(!jobId||!/^[0-9a-fA-F]{24}$/.test(jobId)){
            return res.status(403).json({message: 'Invalid job ID'})
        }
        //find job
        const job=await jobModel.findOne({
            _id:jobId,
            moderationStatus:'published',
            isActive:true,
            applicationDeadline:{$gte:new Date()}
        })
        if (!job) {
            return res.status(404).json({
                message: 'Job not found or no longer available'
            })
        }
        //check whether the  job is already saved
        const existingSavedJob=await savedJobModel.findOne({
            user:req.user.userId,
            job:jobId
        })
         if (existingSavedJob) {
            return res.status(409).json({
                message: 'Job already saved'
            })
        }
        //save the job
        const savedJob=await savedJobModel.create({
            user:req.user.userId,
            job:jobId
        })
        res.status(201).json({
            message: 'Job saved successfully',
            savedJob
        })

    } catch (error) {
         // Handle duplicate entry caused by concurrent requests
        if (error.code === 11000) {
            return res.status(409).json({
                message: 'Job already saved'
            })
        }
        res.status(500).json({
            message: 'Server error',
            error: error.message
        })
    }
}


exports.getMySavedJobsController = async (req, res) => {
    try {
        // Only job seekers can view their saved jobs
        if (req.user.role !== 'jobSeeker') {
            return res.status(403).json({
                message: 'Only job seekers can view saved jobs'
            })
        }

        // Fetch saved jobs belonging to the logged-in user
        const savedJobs = await savedJobModel.find({
            user: req.user.userId
        })
        .populate({
            path: 'job',
            select: 'title companyName description location jobType workMode salaryMin salaryMax experienceLevel skills applicationDeadline moderationStatus isActive',
            populate: {
                path: 'postedBy',
                select: 'companyLogo'
            }
        })
        .sort({ createdAt: -1 })

        res.status(200).json({
            message: 'Saved jobs fetched successfully',
            count: savedJobs.length,
            savedJobs
        })

    } catch (error) {
        res.status(500).json({
            message: 'Server error',
            error: error.message
        })
    }
}


exports.removeSavedJobController = async (req, res) => {
    try {
        // Only job seekers can remove saved jobs
        if (req.user.role !== 'jobSeeker') {
            return res.status(403).json({
                message: 'Only job seekers can remove saved jobs'
            })
        }

        // Get saved job ID from route parameters
        const { jobId } = req.params

        // Validate saved job ID
        if (!jobId || !/^[0-9a-fA-F]{24}$/.test(jobId)) {
            return res.status(400).json({
                message: 'Invalid saved job ID'
            })
        }

        // Find and remove the saved job belonging to the logged-in user
        const savedJob = await savedJobModel.findOneAndDelete({
            _id: jobId,
            user: req.user.userId
        })

        if (!savedJob) {
            return res.status(404).json({
                message: 'Saved job not found'
            })
        }

        res.status(200).json({
            message: 'Saved job removed successfully'
        })

    } catch (error) {
        res.status(500).json({
            message: 'Server error',
            error: error.message
        })
    }
}

