import React from 'react';

// Define the prop types for the FeedbackModal component
interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  resetSession: () => void;  // Type for resetSession function
}

const FeedbackModal: React.FC<FeedbackModalProps> = ({ isOpen, onClose, resetSession }) => {
  if (!isOpen) return null; // Don't render if modal is closed
  const [feedbackValue, setFeedbackValue] = React.useState("");
  const [submitted, setSubmitted] = React.useState(false);


  const handleSubmit = (e: React.FormEvent) => {
    setSubmitted(true);
    e.preventDefault();
    if (feedbackValue.trim() !== "") {
      resetSession(); // Call resetSession on form submission
      onClose();
    }

  }
  return (
    <div
      className="fixed inset-0 flex items-center justify-center z-50"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Overlay */}
      <div className="absolute inset-0 bg-black bg-opacity-50"></div>

      {/* Modal Card */}
      <div className="relative bg-white rounded-lg shadow-xl w-11/12 max-w-md p-6 z-10">
        {/* Close Button */}
        <button
          className="absolute top-4 right-4 text-teal-500 hover:text-teal-700 
                     text-2xl transform transition-transform duration-300 hover:rotate-90 hover:scale-110"
          onClick={onClose}
        >
          ✕
        </button>

        {/* Header */}
        <h2 className="text-2xl font-semibold mb-4 text-teal-600">
        Testing Feedback
        </h2>

        {/* Description */}
        {/* <p className="text-gray-700 mb-4">
          Testing Feedback
        </p> */}

        {/* Form */}
        <form className="flex flex-col gap-4">
          <label className="flex flex-col text-gray-700">
            Your Feedback:
            <textarea
              rows={4}
              onChange={(e) => setFeedbackValue(e.target.value)}
              value={feedbackValue}
              placeholder="Type your feedback here..."
              className={`mt-2 p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-400 ${submitted && ['', null, undefined].includes(feedbackValue) && 'border-red-500'}`}
            />
            {submitted && ['', null, undefined].includes(feedbackValue) && (
              <p className="text-sm text-red-500  pt-1">
                Please enter a Feedback.
              </p>
            )}
          </label>


          <button
            type="submit" onClick={handleSubmit}
            className="bg-teal-500 text-white rounded-md px-4 py-2 hover:bg-teal-600 transition-colors"
          >
            Submit Feedback
          </button>
        </form>
      </div>
    </div>
  );
};

export default FeedbackModal;
