import 'dotenv/config';
import {createApp} from './routes.ts';
const port=Number(process.env.PORT||3001);
createApp().listen(port,()=>console.log(`Kumquat: http://localhost:${port}`));
