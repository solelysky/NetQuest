
const feedbackForm = document.getElementById('feedback-form');
const feedbackMessage = document.getElementById('feedback-message');
const submitButton = feedbackForm.querySelector('.submit-button');

// Display feedback messages
function showMessage(message, type) {
    feedbackMessage.textContent = message;
    feedbackMessage.className = type;
}

// Submit feedback
feedbackForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const experienceRating = feedbackForm.querySelector(
        'input[name="experienceRating"]:checked'
    );

    const difficultyRating = feedbackForm.querySelector(
        'input[name="difficultyRating"]:checked'
    );

    // Check required ratings
    if (!experienceRating || !difficultyRating) {
        showMessage(
            'Please provide both your experience and difficulty ratings.',
            'error'
        );
        return;
    }

    const feedbackData = {
        experienceRating: Number(experienceRating.value),
        difficultyRating: Number(difficultyRating.value),
        liked: document.getElementById('liked').value.trim(),
        suggestions: document.getElementById('suggestions').value.trim()
    };

    try {
        submitButton.disabled = true;
        submitButton.textContent = 'SUBMITTING...';

        const response = await fetch('/api/feedback', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'same-origin',
            body: JSON.stringify(feedbackData)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || 'Could not submit feedback.');
        }

        showMessage(result.message, 'success');
        feedbackForm.reset();

    } catch (error) {
        showMessage(error.message, 'error');

    } finally {
        submitButton.disabled = false;
        submitButton.textContent = 'SUBMIT FEEDBACK →';
    }
});

// Clear previous messages when the form is reset
feedbackForm.addEventListener('reset', () => {
    feedbackMessage.textContent = '';
    feedbackMessage.className = '';
});
