const userModel = require('../models/userModel')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')



exports.registerController = async (req, res) => {
    try {
        const {
            username,
            email,
            password,
            role,
            phone,
            companyName,
            website,
            companyLocation,
            industry,
            companySize,
            companyDescription
        } = req.body

        // Validate common required fields
        if (!username || !email || !password || !role) {
            return res.status(400).json({
                message: 'Please fill all required fields'
            })
        }

        // Validate role
        if (!['jobSeeker', 'recruiter'].includes(role)) {
            return res.status(400).json({
                message: 'Invalid role'
            })
        }

        // Validate recruiter-specific fields
        if (role === 'recruiter') {
            if (
                !companyName ||
                !website ||
                !companyLocation ||
                !industry ||
                !companySize ||
                !companyDescription
            ) {
                return res.status(400).json({
                    message: 'Please provide all required company details'
                })
            }
        }

        // Check whether user already exists
        const existingUser = await userModel.findOne({ email })

        if (existingUser) {
            return res.status(409).json({
                message: 'User already exists'
            })
        }

        // Hash password
        const hashPassword = await bcrypt.hash(password, 10)

        // Create new user
        const newUser = new userModel({
            username,
            email,
            password: hashPassword,
            role,
            phone,

            // Save company details only for recruiters
            ...(role === 'recruiter' && {
                companyName,
                website,
                companyLocation,
                industry,
                companySize,
                companyDescription
            })
        })

        await newUser.save()

        res.status(200).json({
            message: 'Registration successful',
            user: {
                id: newUser._id,
                username: newUser.username,
                email: newUser.email,
                role: newUser.role,
                recruiterStatus: newUser.recruiterStatus
            }
        })

    } catch (error) {
        console.error('Registration error:', error.message)

        res.status(500).json({
            message: 'Registration failed due to a server error'
        })
    }
}


exports.loginController = async (req, res) => {
    try {
        const { email, password } = req.body

        // if (typeof email==='string') {
        //     email=email.trim().toLowerCase()
        // }
        if (!email || !password) {
            return res.status(400).json({ message: 'Please enter email and password' })
        }
        const user = await userModel.findOne({ email })
        if (!user) {
            return res.status(404).json({ message: 'User not found' })
        }
        const passwordMatch = await bcrypt.compare(password, user.password)
        if (!passwordMatch) {
            return res.status(401).json({ message: 'Invalid email or password' })
        }
        const token = jwt.sign(
            { userId: user._id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: '1d' }
        )
        res.status(200).json({
            message: 'Login successful',
            token,
            user: {
                id: user._id,
                username: user.username,
                email: user.email,
                role: user.role,
                recruiterStatus: user.recruiterStatus
            }
        })
    } catch (error) {
        console.error('Login error:', error.message)
        res.status(500).json({ message: 'Login failed due to a server error'})
    }
}

exports.getMyProfileController = async (req, res) => {
    // Fetch the logged-in user's profile
    try {
        const user = await userModel.findById(req.user.userId).select('-password')
        if (!user) {
            return res.status(404).json({ message: 'User not found' })
        }
        res.status(200).json({
            message: 'Profile fetched successfully',
            user
        })
    } catch (error) {
        res.status(500).json({ message: 'Server error', error: error.message })
    }
}


exports.updateMyProfileController = async (req, res) => {
    try {
        const allowedFields = ['username', 'phone', 'bio']

        if (req.user.role === 'jobSeeker') {
            allowedFields.push(
                'location',
                'skills',
                'experienceLevel',
                'preferredJobRole',
                'education'
            )
        }

        if (req.user.role === 'recruiter') {
            allowedFields.push(
                'companyName',
                'officialEmail',
                'website',
                'companyLocation',
                'industry',
                'companySize',
                'companyDescription',
                'companyLogo'
            )
        }

        const updates = {}

        allowedFields.forEach(field => {
            if (req.body[field] !== undefined) {
                updates[field] = req.body[field]
            }
        })

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                message: 'No valid fields provided for update'
            })
        }
        // Validate string fields
const stringFields = [
            'username',
            'phone',
            'bio',
            'location',
            'experienceLevel',
            'preferredJobRole',
            'companyName',
            'officialEmail',
            'website',
            'companyLocation',
            'industry',
            'companySize',
            'companyDescription'
        ]
      
        for (const field of stringFields) {
            if(updates[field]!==undefined){
                if(typeof updates[field]!=='string'){
                    return res.status(400).json({message:`${field} must be a string`})
                }
                updates[field]=updates[field].trim()
            }
        }

        // Validate skills
        if (updates.skills !== undefined) {
            if (
                !Array.isArray(updates.skills) ||
                !updates.skills.every(skill => typeof skill === 'string')
            ) {
                return res.status(400).json({
                    message: 'Skills must be an array of strings'
                })
            }

            updates.skills = updates.skills
                .map(skill => skill.trim())
                .filter(Boolean)
        }

        // Validate education
if (updates.education !== undefined) {
    const education = updates.education

    // Check whether education is an object
    if (
        typeof education !== 'object' ||
        education === null ||
        Array.isArray(education)
    ) {
        return res.status(400).json({
            message: 'Invalid education details'
        })
    }

    const { degree, institution, graduationYear } = education

    // Validate field types
    if (
        (degree !== undefined && typeof degree !== 'string') ||
        (institution !== undefined && typeof institution !== 'string')
    ) {
        return res.status(400).json({
            message: 'Invalid education details'
        })
    }

    const cleanDegree = (degree || '').trim()
    const cleanInstitution = (institution || '').trim()

    // Treat an empty graduation year as not provided
    const hasYear =
        graduationYear !== undefined &&
        graduationYear !== null &&
        String(graduationYear).trim() !== ''

    const hasEducationDetails =
        cleanDegree || cleanInstitution || hasYear

    // If any education detail is entered, require all three
    if (hasEducationDetails) {
        if (!cleanDegree || !cleanInstitution || !hasYear) {
            return res.status(400).json({
                message: 'Please provide all education details'
            })
        }

        const year = Number(graduationYear)

        if (
            !Number.isInteger(year) ||
            year < 1950 ||
            year > new Date().getFullYear() + 10
        ) {
            return res.status(400).json({
                message: 'Invalid graduation year'
            })
        }
    }

    updates.education = {
        degree: cleanDegree,
        institution: cleanInstitution,
        graduationYear: hasYear ? Number(graduationYear) : undefined
    }
}

        if (updates.username !== undefined && !updates.username) {
            return res.status(400).json({
                message: 'Username cannot be empty'
            })
        }

        if (updates.companyName !== undefined && !updates.companyName) {
            return res.status(400).json({
                message: 'Company name cannot be empty'
            })
        }

        const user = await userModel.findById(req.user.userId)

        if (!user) {
            return res.status(404).json({ message: 'User not found' })
        }

        Object.assign(user, updates)

        await user.save()

        const updatedUser = await userModel.findById(user._id).select('-password')

        res.status(200).json({
            message: 'Profile updated successfully',
            user: updatedUser
        })

    } catch (error) {
        console.error('Profile update error:', error)
        res.status(500).json({
            message: 'Server error',
            error: error.message
        })
    }
}


exports.uploadProfileImageController = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'Please upload an image' })
        }
        const user = await userModel.findById(req.user.userId)

        if (!user) {
            return res.status(404).json({ message: 'User not found' })
        }
        //assign uploaded image path
        user.profileImage = `/uploads/${req.file.filename}`
        await user.save()
        res.status(200).json({
            message: 'Profile image uploaded successfully',
            profileImage: user.profileImage
        })
    } catch (error) {
        res.status(500).json({
            message: 'Server error',
            error: error.message
        })
    }
}

exports.uploadResumeController = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({ message: 'Please upload a resume' })
        }
        const user = await userModel.findById(req.user.userId)
        if (!user) {
            return res.status(404).json({ message: 'User not found' })
        }
        user.resume = `/uploads/resumes/${req.file.filename}`
        await user.save()
        res.status(200).json({
            message: 'Resume uploaded successfully',
            resume: user.resume
        })
    } catch (error) {
        res.status(500).json({
            message: 'Server error',
            error: error.message
        })
    }
}

// Upload company logo
exports.uploadCompanyLogoController = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                message: 'Please upload a company logo'
            })
        }

        const user = await userModel.findById(req.user.userId)

        if (!user) {
            return res.status(404).json({
                message: 'User not found'
            })
        }

        user.companyLogo = `/uploads/${req.file.filename}`

        await user.save()

        res.status(200).json({
            message: 'Company logo uploaded successfully',
            companyLogo: user.companyLogo
        })

    } catch (error) {
        res.status(500).json({
            message: 'Server error',
            error: error.message
        })
    }
}


//change password
exports.changePasswordController = async (req, res) => {
    try {
        const {currentPassword,newPassword,confirmPassword}=req.body
        if(!currentPassword||!newPassword||!confirmPassword){
            return res.status(400).json({message: 'Please fill all password fields'})
        }
        //validate new password length
        if(newPassword.length<8){
            return res.status(400).json({message: 'New password must contain at least 8 characters'})
        }
        //check whether new passwd and confirm psw match
        if(newPassword!==confirmPassword){
            return res.status(400).json({message: 'New password and confirm password do not match'})
        }
        //prevent using the current password again
        if(currentPassword===newPassword){
            return res.status(400).json({message: 'New password must be different from current password'})
        }
        //find the currently logged-in user
        const user=await userModel.findById(req.user.userId)
        if(!user){
            return res.status(404).json({message: 'User not found'})
        }
        //verify the current password
        const isPasswordMatch=await bcrypt.compare(currentPassword,user.password)
       
        if(!isPasswordMatch){
            return res.status(401).json({message: 'Current password is incorrect'})
        }
        const hashedPassword=await bcrypt.hash(newPassword,10)
        user.password=hashedPassword
        await user.save()
        res.status(200).json({message: 'Password changed successfully'})

    } catch (error) {
         console.error('Change password error:', error.message)

        res.status(500).json({
            message: 'Failed to change password'
        })
    }
}