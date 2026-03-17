import React, { useState } from 'react';
import { UserDetailsModalProps } from '../../domain/types';

const UserDetailsModal: React.FC<UserDetailsModalProps> = ({ setShowUserNameModals }) => {
    const [name, setName] = useState('');
    const [submit, setSubmit] = useState(false);
    const handleStart = () => {
        setSubmit(true)
        if (name.trim() !== '') {
            sessionStorage.setItem('userName', name);
            setShowUserNameModals(false);
        }

    };

    return (
        <div className="fixed inset-0 flex items-center justify-center z-50">
            {/* Overlay with blur */}
            <div className="absolute inset-0 bg-black bg-opacity-50 backdrop-blur-sm"></div>,
            {/* Modal Card */}
            <div className="relative bg-white rounded-lg shadow-xl w-11/12 max-w-md p-6 z-10">
                {/* Header */}
                <div className="flex justify-center items-center mb-4">
                    <img
                        src="image/linqMDlogoNew.jpg"
                        alt="LinqMD Logo"
                        className="w-[24px] h-[24px]"
                    />
                    <h2 className="text-2xl font-semibold text-teal-600 ml-2">
                        Welcome to LinQMD
                    </h2>
                </div>
                <p className="text-base  text-teal-600 mb-2  text-center">
                    Appointment Booking Module - Testing Phase
                </p>
                Z




                {/* Description */}
                {/* <p className="text-gray-600 mb-2">
                    Please enter your name to start the process.
                </p> */}

                {/* Form */}
                <form className="flex flex-col gap-4">
                    <label className="flex flex-col text-gray-700">
                        <input
                            type="text"
                            placeholder="Type your Name here..."
                            onChange={(e) => setName(e.target.value)}
                            className={`mt-2 p-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-400 ${submit && ['', null, undefined].includes(name) && 'border-red-500'}`}
                        />
                        {/* Error Message */}
                        {submit && ['', null, undefined].includes(name) && (
                            <p className="text-sm text-red-500 mb-4 pt-1">
                                Please enter a valid name.
                            </p>
                        )}
                    </label>

                    <button
                        type="submit"
                        onClick={(event) => {
                            event.preventDefault();
                            handleStart();
                        }}
                        className="bg-teal-500 text-white rounded-md px-4 py-2 hover:bg-teal-600 transition-colors"
                    >
                        Start
                    </button>
                </form>
            </div>
        </div>

    );
};

export default UserDetailsModal;

