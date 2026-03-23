import json
import os

filepath = 'translations.json'

with open(filepath, 'r', encoding='utf-8') as f:
    data = json.load(f)

new_en_keys = {
    'review': 'Review',
    'bookingDetails': 'Booking Details',
    'forText': 'For',
    'date': 'Date',
    'time': 'Time',
    'confirmAndBookAppointment': 'Confirm & Book Appointment',
    'processing': 'Processing...',
    'pleaseWaitConfirming': 'Please wait while we confirm your slot.',
    'bookingFailed': 'Booking Failed',
    'connectionInterruption': 'Connection interruption. Please try again.',
    'maxAttemptsReached': 'Maximum attempts reached. Please start over.',
    'retryText': 'Retry',
    'endSession': 'End Session',
    'slotUnavailable': 'Slot Unavailable',
    'slotTaken': 'This slot has just been taken. Please choose another.',
    'changeSlot': 'Change Slot',
    'bookingConfirmed': 'Booking Confirmed',
    'patientDetails': 'Patient Details',
    'nameText': 'Name',
    'dobGender': 'DOB / Gender',
    'contactText': 'Contact',
    'helpDoctorPrepare': 'Help your doctor prepare for your visit.',
    'shareSymptoms': 'Share Symptoms with Doctor',
    'doItLater': 'I will do it later'
}

new_hi_keys = {
    'review': 'समीक्षा',
    'bookingDetails': 'बुकिंग विवरण',
    'forText': 'के लिए',
    'date': 'दिनांक',
    'time': 'समय',
    'confirmAndBookAppointment': 'पुष्टि करें और अपॉइंटमेंट बुक करें',
    'processing': 'प्रक्रिया चल रही है...',
    'pleaseWaitConfirming': 'कृपया प्रतीक्षा करें जबकि हम आपके स्लॉट की पुष्टि कर रहे हैं।',
    'bookingFailed': 'बुकिंग विफल',
    'connectionInterruption': 'कनेक्शन में रुकावट। कृपया पुनः प्रयास करें।',
    'maxAttemptsReached': 'अधिकतम प्रयास पूरे हुए। कृपया फिर से शुरू करें।',
    'retryText': 'पुनः प्रयास करें',
    'endSession': 'सत्र समाप्त करें',
    'slotUnavailable': 'स्लॉट अनुपलब्ध',
    'slotTaken': 'यह स्लॉट अभी-अभी बुक हो गया है। कृपया दूसरा चुनें।',
    'changeSlot': 'स्लॉट बदलें',
    'bookingConfirmed': 'बुकिंग पक्की हो गई',
    'patientDetails': 'मरीज का विवरण',
    'nameText': 'नाम',
    'dobGender': 'जन्म तिथि / लिंग',
    'contactText': 'संपर्क',
    'helpDoctorPrepare': 'अपने डॉक्टर को आपकी यात्रा के लिए तैयार करने में मदद करें।',
    'shareSymptoms': 'डॉक्टर के साथ लक्षण साझा करें',
    'doItLater': 'मैं इसे बाद में करूँगा'
}

new_kn_keys = {
    'review': 'ಪರಿಶೀಲಿಸಿ',
    'bookingDetails': 'ಬುಕಿಂಗ್ ವಿವರಗಳು',
    'forText': 'ಗಾಗಿ',
    'date': 'ದಿನಾಂಕ',
    'time': 'ಸಮಯ',
    'confirmAndBookAppointment': 'ಖಚಿತಪಡಿಸಿ ಮತ್ತು ಅಪಾಯಿಂಟ್ಮೆಂಟ್ ಕಾಯ್ದಿರಿಸಿ',
    'processing': 'ಪ್ರಕ್ರಿಯೆಗೊಳಿಸಲಾಗುತ್ತಿದೆ...',
    'pleaseWaitConfirming': 'ನಾವು ನಿಮ್ಮ ಸ್ಲಾಟ್ ಅನ್ನು ಖಚಿತಪಡಿಸುವಾಗ ದಯವಿಟ್ಟು ಕಾಯಿರಿ.',
    'bookingFailed': 'ಬುಕಿಂಗ್ ವಿಫಲವಾಗಿದೆ',
    'connectionInterruption': 'ಸಂಪರ್ಕ ಕಡಿತ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    'maxAttemptsReached': 'ಗರಿಷ್ಠ ಪ್ರಯತ್ನಗಳನ್ನು ತಲುಪಲಾಗಿದೆ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಾರಂಭಿಸಿ.',
    'retryText': 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ',
    'endSession': 'ಸೆಷನ್ ಕೊನೆಗೊಳಿಸಿ',
    'slotUnavailable': 'ಸ್ಲಾಟ್ ಲಭ್ಯವಿಲ್ಲ',
    'slotTaken': 'ಈ ಸ್ಲಾಟ್ ಅನ್ನು ಈಗತಾನೆ ಬೇರೆಯವರು ತೆಗೆದುಕೊಂಡಿದ್ದಾರೆ. ದಯವಿಟ್ಟು ಇನ್ನೊಂದನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
    'changeSlot': 'ಸ್ಲಾಟ್ ಬದಲಾಯಿಸಿ',
    'bookingConfirmed': 'ಬುಕಿಂಗ್ ಖಚಿತಪಡಿಸಲಾಗಿದೆ',
    'patientDetails': 'ರೋಗಿಯ ವಿವರಗಳು',
    'nameText': 'ಹೆಸರು',
    'dobGender': 'ಹುಟ್ಟಿದ ದಿನಾಂಕ / ಲಿಂಗಂ',
    'contactText': 'ಸಂಪರ್ಕ',
    'helpDoctorPrepare': 'ನಿಮ್ಮ ಭೇಟಿಗಾಗಿ ತಯಾರಾಗಲು ವೈದ್ಯರಿಗೆ ಸಹಾಯ ಮಾಡಿ.',
    'shareSymptoms': 'ವೈದ್ಯರೊಂದಿಗೆ ರೋಗಲಕ್ಷಣಗಳನ್ನು ಹಂಚಿಕೊಳ್ಳಿ',
    'doItLater': 'ನಾನು ಇದನ್ನು ನಂತರ ಮಾಡುತ್ತೇನೆ'
}

new_te_keys = {
    'review': 'సమీక్షించండి',
    'bookingDetails': 'బుకింగ్ వివరాలు',
    'forText': 'కొరకు',
    'date': 'తేదీ',
    'time': 'సమయం',
    'confirmAndBookAppointment': 'నిర్ధారించండి & బుక్ చేయండి',
    'processing': 'ప్రాసెస్ చేయబడుతోంది...',
    'pleaseWaitConfirming': 'మేము మీ స్లాట్‌ను నిర్ధారించే వరకు వేచి ఉండండి.',
    'bookingFailed': 'బుకింగ్ విఫలమైంది',
    'connectionInterruption': 'కనెక్షన్ అంతరాయం. మళ్లీ ప్రయత్నించండి.',
    'maxAttemptsReached': 'గరిష్ట ప్రయత్నాలు చేరుకున్నాయి.',
    'retryText': 'మళ్లీ ప్రయత్నించండి',
    'endSession': 'సెషన్ ముగించు',
    'slotUnavailable': 'స్లాట్ అందుబాటులో లేదు',
    'slotTaken': 'ఈ స్లాట్ ఇప్పుడు తీసుకోబడింది.',
    'changeSlot': 'స్లాట్ మార్చండి',
    'bookingConfirmed': 'బుకింగ్ నిర్ధారించబడింది',
    'patientDetails': 'రోగి వివరాలు',
    'nameText': 'పేరు',
    'dobGender': 'పుట్టిన తేదీ / లింగం',
    'contactText': 'సంప్రదించండి',
    'helpDoctorPrepare': 'డాక్టర్‌కు సహాయం చేయండి.',
    'shareSymptoms': 'డాక్టర్‌తో లక్షణాలను పంచుకోండి',
    'doItLater': 'నేను దీన్ని తర్వాత చేస్తాను'
}

new_ta_keys = {
    'review': 'மதிப்பாய்வு',
    'bookingDetails': 'முன்பதிவு விவரங்கள்',
    'forText': 'க்கு',
    'date': 'தேதி',
    'time': 'நேரம்',
    'confirmAndBookAppointment': 'உறுதிசெய்து முன்பதிவு செய்யவும்',
    'processing': 'செயலாக்குகிறது...',
    'pleaseWaitConfirming': 'காத்திருக்கவும்.',
    'bookingFailed': 'முன்பதிவு தோல்வியடைந்தது',
    'connectionInterruption': 'இணைப்பு துண்டிக்கப்பட்டது. மீண்டும் முயற்சிக்கவும்.',
    'maxAttemptsReached': 'அதிகபட்ச முயற்சிகள் எட்டப்பட்டன.',
    'retryText': 'மீண்டும் முயற்சி செய்',
    'endSession': 'அமர்வை முடி',
    'slotUnavailable': 'ஸ்லாட் கிடைக்கவில்லை',
    'slotTaken': 'இந்த ஸ்லாட் இப்போதுதான் எடுக்கப்பட்டது.',
    'changeSlot': 'ஸ்லாட்டை மாற்று',
    'bookingConfirmed': 'முன்பதிவு உறுதிசெய்யப்பட்டது',
    'patientDetails': 'நோயாளி விவரங்கள்',
    'nameText': 'பெயர்',
    'dobGender': 'பிறந்த தேதி / பாலினம்',
    'contactText': 'தொடர்பு',
    'helpDoctorPrepare': 'உங்கள் மருத்துவருக்கு உதவுங்கள்.',
    'shareSymptoms': 'மருத்துவரிடம் பகிரவும்',
    'doItLater': 'நான் இதை பின்னர் செய்கிறேன்'
}


maps = {'en': new_en_keys, 'hi': new_hi_keys, 'kn': new_kn_keys, 'te': new_te_keys, 'ta': new_ta_keys}

for lang in data:
    to_merge = maps.get(lang, new_en_keys)
    for k, v in to_merge.items():
        data[lang][k] = v

with open(filepath, 'w', encoding='utf-8') as f:
    json.dump(data, f, indent=4, ensure_ascii=False)
    
print("Updated successfully!")
