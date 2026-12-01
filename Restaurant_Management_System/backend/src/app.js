import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { router } from './routes/index.js';
import { notFound, handleError } from './middlewares/errors.js';

export const app = express();
app.disable('x-powered-by');
app.use(helmet());
app.use(cors());
app.use(express.json({ limit: '100kb' }));
app.use('/api', router);
app.use(notFound);
app.use(handleError);
