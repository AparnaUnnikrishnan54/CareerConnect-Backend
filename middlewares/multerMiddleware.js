const multer=require('multer')
const path=require('path')
const crypto=require('crypto')


const storage=multer.diskStorage({
    destination:(req,file,callback)=>{
        callback(null,'uploads/')
    },
    filename:(req,file,callback)=>{
        const uniqueName=`${crypto.randomUUID()}${path.extname(file.originalname)}`
        callback(null,uniqueName)
    }
})

const fileFilter=(req,file,callback)=>{
    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp']
    if(allowedTypes.includes(file.mimetype)){
        callback(null,true)
    }
    else{
        callback(new Error('Only JPG, PNG and WEBP images are allowed'))
    }
}

const upload=multer({
    storage,
    fileFilter,
    limits:{fileSize: 2 * 1024 * 1024}
})

module.exports=upload