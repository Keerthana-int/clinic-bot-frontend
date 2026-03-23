import { AppointmentScheduler } from "../components/appointment-scheduler";
import logger from "../lib/logger";

export default function Home() {
  logger.info("Home: Rendering Home Page.");
  return (
    <main className="h-dvh w-full">
      <AppointmentScheduler />
    </main>
  );
}