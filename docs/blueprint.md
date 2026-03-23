# **App Name**: LinQMD Appointment Scheduler

## Core Features:

- Speech-to-Text Input: Transcribe user speech into text for appointment scheduling using Google Gemini's live audio API.
- AI-Powered Conversation: Manage appointment scheduling conversations using the Google Gemini model, following defined conversation states and instructions for a smooth user experience; uses tool calls to get possible consultations and find the best available appointment slots.
- Intelligent Date and Time Validation: Validate user-provided dates and times to ensure they are in the future, preventing scheduling errors, by calling an external validation tool.
- Location Detection for Clinic Suggestions: Ask for permission to use the client's location in order to locate suitable nearby clinics when booking appointments.
- Tool-Driven Consultation Types: Determine, based on the user's specification of doctor, what possible consultations can be booked.
- Slot Finding: Use available tools to locate an open slot with the desired doctor and clinic, after the time and doctor/clinic has been settled. It provides appointment booking functionality for specific slots and locations. When presenting timeslots, the agent will first ask the user for consent to reveal their location; only when consent has been granted will the app find timeslots nearest to the patient.
- Appointment Confirmation Display: Display a clear confirmation message after an appointment is booked, making sure the appointment details are what the user intended, by showing all the details in one confirmation card.

## Style Guidelines:

- Primary color: A soft sky blue (#8ab4f8), reflecting reliability and calm for healthcare interactions.
- Background color: A very light, desaturated blue-gray (#1e1f22) for a clean, professional feel.
- Accent color: A gentle lavender (#a788d9), complementing the primary blue for highlights and interactive elements.
- Body and headline font: 'PT Sans' (sans-serif) for readability and a modern, accessible appearance.
- Code font: 'Source Code Pro' (monospace) for any technical displays, ensuring clarity.
- Use simple, clear icons for ease of understanding, particularly for controls like recording and reset.
- Employ a conversational layout, with messages clearly distinguished to improve understanding and guide the user through the booking process.