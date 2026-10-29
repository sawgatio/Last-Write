import { prisma } from "./config/db.js";
import app from "./app/app.js";
import './workers/order.worker.js';
import "dotenv/config";


const port = process.env.PORT || 3000;


async function startServer() {
    await prisma.$connect();
    app.listen(port, () => {
      console.log(`Server is running on port ${port}`);
    });
}

startServer().catch((error) => {
    console.error("Error starting server:", error);
    process.exit(1);
});

