// Get session ID from URL
const urlParams = new URLSearchParams(window.location.search);
const sessionId = urlParams.get('session_id');

if (sessionId) {
  // Fetch checkout session details from server
  fetch(`/checkout-session?sessionId=${sessionId}`)
    .then(response => response.json())
    .then(session => {
      // Display formatted session data
      const sessionJSON = JSON.stringify(session, null, 2);
      document.getElementById('session-data').textContent = sessionJSON;
    })
    .catch(error => {
      console.error('Error fetching session:', error);
      document.getElementById('session-data').textContent = 'Error loading session data';
    });
} else {
  document.getElementById('session-data').textContent = 'No session ID provided';
}
