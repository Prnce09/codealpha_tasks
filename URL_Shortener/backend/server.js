import express from 'express';
import dotenv from 'dotenv';
import connectDB from './src/config/db.js';
import urlRoutes from './src/routes/url.routes.js';
import { redirectToOriginalUrl} from './src/controllers/url.controller.js';

//Load env variables
dotenv.config();

const app = express();


//Connect to database
await connectDB();

const PORT = process.env.PORT || 3000;

//Middleware
app.use(express.json());
app.use('/api/urls', urlRoutes);
app.get('/:shortCode', redirectToOriginalUrl);

//test route
app.get('/', (req, res) =>{
    res.status(200).json({
        success: true,
       message: "URL SHortener API is running"
    });
});
app.listen(PORT, ()=>{
    console.log(`Server is running on port ${PORT}`);
})