const fs = require('fs')
const path = require('path')

// const { GoogleGenAI } = require('@google/genai')
const Groq = require('groq-sdk')
const { PDFParse } = require('pdf-parse')

const applicationModel = require('../models/applicationModel')
const jobModel = require('../models/jobModel')

// exports.analyzeApplicantResumeController = async (req, res) => {
//     let parser
//     try {

//         if (req.user.role !== 'recruiter') {
//             return res.status(403).json({ message: 'Only recruiters can analyse applicant resumes' })
//         }
//         const { id } = req.params
//         // Validate application ID
//         if (!id || !/^[0-9a-fA-F]{24}$/.test(id)) {
//             return res.status(400).json({ message: 'Invalid application ID' })
//         }
//         //find the application
//         const application = await applicationModel.findById(id)
//         if (!application) {
//             return res.status(404).json({ message: 'Application not found' })
//         }
//         //find the job and verify recruiter ownership
//         const job = await jobModel.findOne({
//             _id: application.job,
//             postedBy: req.user.userId
//         })
//         if (!job) {
//             return res.status(403).json({ message: 'You are not authorized to analyse this application' })
//         }
//         // Check whether the resume exists (resumeSnapshot field contains the resume path)
//         if (!application.resumeSnapshot) {
//             return res.status(404).json({ message: 'Applicant resume not found' })
//         }
//         //constructing the pdf file path (inside uploads/resumes)
//         const resumeDirectory = path.resolve(__dirname, '..', 'uploads', 'resumes')
//         const filename = path.basename(application.resumeSnapshot)
//         const filePath = path.resolve(resumeDirectory, filename)
        
// // console.log('Resume Snapshot:', application.resumeSnapshot)
// // console.log('Resume Directory:', resumeDirectory)
// // console.log('Constructed File Path:', filePath)
// // console.log('File Exists:', fs.existsSync(filePath))


//         //validate file path
//         if (!filePath.startsWith(resumeDirectory + path.sep)) {
//             return res.status(400).json({
//                 message: 'Invalid resume path'
//             })
//         }

//         //checks whether the file actually exists
//         if (!fs.existsSync(filePath)) {
//             return res.status(404).json({
//                 message: 'Resume PDF file not found'
//             })
//         }

//         // Read the PDF from the server
//         //A PDF is stored as binary data, not ordinary readable text. A Buffer represents the file's raw bytes in Node.js.
//         const resumeBuffer = fs.readFileSync(filePath)

//         // Check PDF file signature (PDF files normally start with the signature %PDF-.)
//         if (resumeBuffer.subarray(0, 5).toString() !== '%PDF-') {
//             return res.status(400).json({
//                 message: 'The uploaded resume is not a valid PDF'
//             })
//         }

//         //extract resume text from the pdf using pdf-parse v2
//         parser = new PDFParse({ data: resumeBuffer })
//         const pdfResult = await parser.getText()
//         const resumeText = pdfResult.text.trim()

//         if (!resumeText) {
//             return res.status(400).json({
//                 message: 'Could not extract text from this resume. It may be a scanned PDF.'
//             })
//         }

//         // Prepare job information for Gemini (we collect the relevant information from the Job document.)
//         const jobDetails = {
//             title: job.title,
//             description: job.description,
//             responsibilities: job.responsibilities,
//             requirements: job.requirements,
//             skills: job.skills,
//             experienceLevel: job.experienceLevel
//         }
//         // Check Gemini API key
//         if (!process.env.GEMINI_API_KEY) {
//             return res.status(500).json({
//                 message: 'Gemini API key is not configured'
//             })
//         }
//         //Connecting to Gemini (This creates a Gemini client.Now your backend can send prompts to Gemini.)
//         const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
//         //creating ai prompt
//         const prompt = `
// You are an AI assistant helping a recruiter evaluate a job applicant's resume.

// Compare the resume with the job details provided below.

// JOB DETAILS:
// ${JSON.stringify(jobDetails, null, 2)}

// APPLICANT RESUME:
// ${resumeText.substring(0, 20000)}

// Return ONLY valid JSON with this exact structure:

// {
//     "matchPercentage": 0,
//     "matchingSkills": [],
//     "missingSkills": [],
//     "missingRequirements": [],
//     "relevantExperience": "",
//     "summary": ""
// }

// Instructions:
// 1. matchPercentage must be an integer from 0 to 100.
// 2. Identify skills that are explicitly supported by the resume.
// 3. List required job skills that are not evident in the resume as missingSkills.
// 4. List job requirements that are not evident in the resume as missingRequirements.
// 5. Describe relevant experience using evidence from the resume only.
// 6. Write a concise, objective applicant summary.
// 7. Do not invent qualifications, skills, or experience.
// 8. Do not treat information that is not mentioned as proof that the applicant lacks it.
// 9. Do not infer or evaluate age, gender, religion, caste, ethnicity, disability, or other personal characteristics.
// 10. Base the assessment only on job-related qualifications and evidence.
// 11. The score is advisory and must not be treated as an automatic hiring decision.
// `

//         //generate ai analysis - sending the resumes(promt) to gemini 
//         const response = await ai.models.generateContent({
//             model: 'gemini-3.1-flash-lite',
//             contents: prompt,
//             config: {
//                 responseMimeType: 'application/json'
//             }
//         })
//         //Converting Gemini's response into JavaScript (Gemini returns its response as text JSON.parse() converts that JSON text into a JavaScript object.)
//         const analysis = JSON.parse(response.text)

//         // Validate the generated score
//         const matchPercentage = Number(analysis.matchPercentage)

//         if (!Number.isFinite(matchPercentage) ||
//             matchPercentage < 0 || matchPercentage > 100) {
//             throw new Error('AI returned an invalid match percentage')
//         }
//         //Sending the analysis(final result) to React frontend
//         res.status(200).json({
//             message: 'AI resume analysis completed successfully',
//             analysis: {
//                 matchPercentage: Math.round(matchPercentage),
//                 matchingSkills: Array.isArray(analysis.matchingSkills)
//                     ? analysis.matchingSkills : [],
//                 missingSkills: Array.isArray(analysis.missingSkills)
//                     ? analysis.missingSkills : [],
//                 missingRequirements: Array.isArray(analysis.missingRequirements)
//                     ? analysis.missingRequirements : [],
//                 relevantExperience: analysis.relevantExperience || '',
//                 summary: analysis.summary || ''
//             },
//             disclaimer: 'AI-generated assessment is advisory. The recruiter must make the final hiring decision.'
//         })




//     } catch (error) {
//         console.error('AI resume screening error:', error)

//         res.status(500).json({
//             message: 'Unable to analyse the resume at the moment',
//             error: error.message
//         })

//     } finally {
//         if (parser) {
//             await parser.destroy().catch(err => {
//                 console.error('PDF parser cleanup error:', err)
//             })
//         }
//     }
// }

const groq = new Groq({
    apiKey: process.env.GROQ_API_KEY
})

exports.analyzeApplicantResumeController = async (req, res) => {
    let parser

    try {
        if (req.user.role !== 'recruiter') {
            return res.status(403).json({
                message: 'Only recruiters can analyse applicant resumes'
            })
        }

        const { id } = req.params

        // Validate application ID
        if (!id || !/^[0-9a-fA-F]{24}$/.test(id)) {
            return res.status(400).json({
                message: 'Invalid application ID'
            })
        }

        // Find the application
        const application = await applicationModel.findById(id)

        if (!application) {
            return res.status(404).json({
                message: 'Application not found'
            })
        }

        // Find the job and verify recruiter ownership
        const job = await jobModel.findOne({
            _id: application.job,
            postedBy: req.user.userId
        })

        if (!job) {
            return res.status(403).json({
                message: 'You are not authorized to analyse this application'
            })
        }

        // Check whether the resume exists
        if (!application.resumeSnapshot) {
            return res.status(404).json({
                message: 'Applicant resume not found'
            })
        }

        // Construct the PDF file path
        const resumeDirectory = path.resolve(
            __dirname, '..', 'uploads', 'resumes'
        )

        const filename = path.basename(application.resumeSnapshot)
        const filePath = path.resolve(resumeDirectory, filename)

        // Validate file path
        if (!filePath.startsWith(resumeDirectory + path.sep)) {
            return res.status(400).json({
                message: 'Invalid resume path'
            })
        }

        // Check whether the file exists
        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                message: 'Resume PDF file not found'
            })
        }

        // Read the PDF
        const resumeBuffer = fs.readFileSync(filePath)

        // Validate PDF signature
        if (resumeBuffer.subarray(0, 5).toString() !== '%PDF-') {
            return res.status(400).json({
                message: 'The uploaded resume is not a valid PDF'
            })
        }

        // Extract resume text using pdf-parse v2
        parser = new PDFParse({ data: resumeBuffer })

        const pdfResult = await parser.getText()
        const resumeText = pdfResult.text.trim()

        if (!resumeText) {
            return res.status(400).json({
                message: 'Could not extract text from this resume. It may be a scanned PDF.'
            })
        }

        // Prepare job information
        const jobDetails = {
            title: job.title,
            description: job.description,
            responsibilities: job.responsibilities,
            requirements: job.requirements,
            skills: job.skills,
            experienceLevel: job.experienceLevel
        }

        // Check Groq API key
        if (!process.env.GROQ_API_KEY) {
            return res.status(500).json({
                message: 'Groq API key is not configured'
            })
        }

        // Create AI prompt
        const prompt = `
You are an AI assistant helping a recruiter evaluate a job applicant's resume.

Compare the resume with the job details provided below.

JOB DETAILS:
${JSON.stringify(jobDetails, null, 2)}

APPLICANT RESUME:
${resumeText.substring(0, 20000)}

Return ONLY valid JSON with this exact structure:

{
    "matchPercentage": 0,
    "matchingSkills": [],
    "missingSkills": [],
    "missingRequirements": [],
    "relevantExperience": "",
    "summary": ""
}

Instructions:
1. matchPercentage must be an integer from 0 to 100.
2. Identify skills that are explicitly supported by the resume.
3. List required job skills that are not evident in the resume as missingSkills.
4. List job requirements that are not evident in the resume as missingRequirements.
5. Describe relevant experience using evidence from the resume only.
6. Write a concise, objective applicant summary.
7. Do not invent qualifications, skills, or experience.
8. Do not treat information that is not mentioned as proof that the applicant lacks it.
9. Do not infer or evaluate age, gender, religion, caste, ethnicity, disability, or other personal characteristics.
10. Base the assessment only on job-related qualifications and evidence.
11. The score is advisory and must not be treated as an automatic hiring decision.
`

        // Generate resume analysis using Groq
        const response = await groq.chat.completions.create({
            model: 'openai/gpt-oss-20b',
            messages: [
                {
                    role: 'user',
                    content: prompt
                }
            ],
            response_format: {
                type: 'json_object'
            },
            temperature: 0.2
        })

        // Convert Groq response into a JavaScript object
        const responseText = response.choices[0].message.content

        const analysis = JSON.parse(responseText)

        // Validate the generated score
        const matchPercentage = Number(analysis.matchPercentage)

        if (
            !Number.isFinite(matchPercentage) ||
            matchPercentage < 0 ||
            matchPercentage > 100
        ) {
            throw new Error('AI returned an invalid match percentage')
        }

        // Send analysis to React frontend
        res.status(200).json({
            message: 'AI resume analysis completed successfully',
            analysis: {
                matchPercentage: Math.round(matchPercentage),

                matchingSkills: Array.isArray(analysis.matchingSkills)
                    ? analysis.matchingSkills : [],

                missingSkills: Array.isArray(analysis.missingSkills)
                    ? analysis.missingSkills : [],

                missingRequirements: Array.isArray(analysis.missingRequirements)
                    ? analysis.missingRequirements : [],

                relevantExperience: analysis.relevantExperience || '',

                summary: analysis.summary || ''
            },
            disclaimer: 'AI-generated assessment is advisory. The recruiter must make the final hiring decision.'
        })

    } catch (error) {
        console.error('AI resume screening error:', error)

        res.status(500).json({
            message: 'Unable to analyse the resume at the moment',
            error: error.message
        })

    } finally {
        if (parser) {
            await parser.destroy().catch(err => {
                console.error('PDF parser cleanup error:', err)
            })
        }
    }
}