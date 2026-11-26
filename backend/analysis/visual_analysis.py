"""
Visual Analysis — backend side (Multi-Modal Analysis Layer).

The backend does NOT analyse video. The frontend (MediaPipe
FaceLandmarker, in the interview room) measures eye contact and
face visibility from the camera and sends the numbers here; this
module only turns those numbers into a score and a note.

Honesty note: there is no CNN, face-recognition or emotion
detection anywhere in this module or on the backend. If the
frontend sends no measurements (eye_contact 0, face not visible),
the score is 0 and the note says so — a missing measurement is
never presented as a good or bad result.
"""

EYE_CONTACT_GOOD = 70
EYE_CONTACT_LOW = 40


def analyze_visual(
    eye_contact: float = 0,
    face_visible: bool = True,
    gaze_stability: float = None,
) -> dict:
    """
    eye_contact: 0-100, percentage of the answer time the
        candidate looked at the camera (measured by frontend).
    face_visible: whether a face was detected at all.
    gaze_stability: optional 0-100 frontend gaze-stability
        measurement; when given it is blended 30/70 with
        eye contact, otherwise eye contact alone is used.
    """
    try:
        eye_contact = max(0.0, min(100.0, float(eye_contact or 0)))
    except (TypeError, ValueError):
        eye_contact = 0.0

    if not face_visible:
        return {
            "eye_contact": round(eye_contact),
            "face_visible": False,
            "visual_score": 0,
            "note": (
                "No face was visible to the camera during this "
                "answer, so no visual score could be measured. "
                "Check lighting and camera framing."
            ),
        }

    if gaze_stability is not None:
        try:
            gaze = max(0.0, min(100.0, float(gaze_stability)))
            visual_score = round(0.7 * eye_contact + 0.3 * gaze)
        except (TypeError, ValueError):
            visual_score = round(eye_contact)
    else:
        visual_score = round(eye_contact)

    if eye_contact >= EYE_CONTACT_GOOD:
        note = "Good eye contact — you looked at the camera for most of this answer."
    elif eye_contact >= EYE_CONTACT_LOW:
        note = "Eye contact was inconsistent — try to look at the camera more steadily."
    elif eye_contact > 0:
        note = "Low eye contact for this answer — try to maintain more consistent eye contact."
    else:
        note = (
            "No eye-contact measurement was received for this answer "
            "(eye contact is 0). This is a missing measurement, not a "
            "score — check that camera tracking is running."
        )

    return {
        "eye_contact": round(eye_contact),
        "face_visible": True,
        "visual_score": visual_score,
        "note": note,
    }
