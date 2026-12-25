// Wraps the browser speech recognition. Returns null when the browser has none.
// The Android keyboard microphone still works in the text field in that case.
export function createRecognizer({ lang = navigator.language, onText, onState, onError }, scope = globalThis) {
  const Recognition = scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
  if (!Recognition) return null;

  const recognition = new Recognition();
  recognition.lang = lang;
  recognition.interimResults = true;
  recognition.continuous = false;

  recognition.onresult = (event) => {
    const transcript = Array.from(event.results).map((result) => result[0].transcript).join(' ');
    onText(transcript.trim());
  };
  recognition.onerror = (event) => onError(event.error);
  recognition.onstart = () => onState(true);
  recognition.onend = () => onState(false);

  return { start: () => recognition.start(), stop: () => recognition.stop() };
}
