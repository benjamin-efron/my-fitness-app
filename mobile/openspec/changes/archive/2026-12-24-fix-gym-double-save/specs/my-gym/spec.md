# Spec Delta

## ADDED Requirements

### Requirement: Saving the gym twice in a row saves it once

Once the user saves the gym, trying to save it again SHALL do nothing until they next open My Gym. The exception is when saving fails: the gym is as it was before, the ticks stay, and they can save again.

#### Scenario: A second try during the save changes nothing

- **WHEN** the user saves the gym, and tries to save it again before the first save is done
- **THEN** it's saved once, and the user ends up where they would after saving once

#### Scenario: A failed save can be tried again

- **WHEN** saving a gym with dumbbell ticked fails, and the user saves again without changing anything
- **THEN** the gym has dumbbell

### Requirement: Leaving while the gym is being saved doesn't stop the save or move the user

The user SHALL be able to leave My Gym while the gym is still being saved. Leaving doesn't stop the save, and when the save is done, the user stays where they went.

#### Scenario: Opening the program early still saves, and stays in the program

- **WHEN** the user ticks dumbbell and saves, then leaves and opens the program before the save is done
- **THEN** the gym has dumbbell, and the user is still in the program
