# Spec Delta

## ADDED Requirements

### Requirement: A refusal after a lost answer isn't called a wrong password

If an answer is lost while signing in, and Cognito then refuses the same request sent again, that may only be because it accepted the first one. The app SHALL then say that there was a connection problem and to try again, not that the password is wrong or why Cognito refused. An answer lost in an earlier try, or in an earlier step of the same one, SHALL NOT change what a refusal means.

#### Scenario: The right password isn't called wrong after a lost answer

- **WHEN** Cognito accepts Sam's password but its answer is lost, and it refuses the same request sent again
- **THEN** he's told that there was a connection problem and to try again, not that the email or password is wrong

#### Scenario: A lost answer doesn't hide a wrong password in the next try

- **WHEN** an answer was lost in Sam's last try, and he now enters a wrong password and every answer arrives
- **THEN** he's told straight away that the email or password is wrong

## MODIFIED Requirements

### Requirement: When something fails, the user is told what happened

The app SHALL tell these apart: a wrong email or password, too many tries, no connection, Cognito not working, a backend that isn't running or working, a backend that refuses the sign-in, and an account that needs a step the app doesn't have. If Cognito refuses for another reason, the app SHALL show that reason. The user can try again without entering their email again.

#### Scenario: A wrong password is told apart from no connection

- **WHEN** Sam enters a wrong password, and later the right one with no connection
- **THEN** he's told first that the email or password is wrong, and then that there's no connection

#### Scenario: Cognito not working is told apart from no connection

- **WHEN** Sam signs in, and Cognito only answers that it's broken, without saying why
- **THEN** he's told that Cognito isn't working right now, not that there's no connection

#### Scenario: An unknown email gets the same answer as a wrong password

- **WHEN** someone enters an email that has no account
- **THEN** they're told that the email or password is wrong

#### Scenario: A step the app doesn't have is explained

- **WHEN** the user pool asks Sam for an emailed code
- **THEN** he's told that his account needs a step this app doesn't have, and he isn't signed in

#### Scenario: A disabled account isn't called a wrong password

- **WHEN** Sam's account is disabled, and he enters the right password
- **THEN** he's told that Cognito refused, with the reason it gave

#### Scenario: No connection is told apart from a backend that isn't running

- **WHEN** Sam is already signed in and the backend can't be reached
- **THEN** he's told that there's no connection if Cognito can't be reached either, and otherwise that the backend isn't running

### Requirement: A lost or old answer isn't mistaken for a real one

While signing in, an answer from Cognito that doesn't fully arrive SHALL count as no connection, unless enough arrived to tell that Cognito isn't working. The app SHALL only say that an account needs another step if Cognito named one. An answer that the phone saved earlier, from Cognito or the backend, SHALL never count as a new one.

#### Scenario: Half an answer isn't called a missing step

- **WHEN** Sam signs in, and the connection drops partway through Cognito's answer
- **THEN** he's told that there's no connection, not that his account needs another step

#### Scenario: A saved answer doesn't hide that there's no connection

- **WHEN** the phone still has an earlier answer from Cognito, has no connection now, and Sam opens the app to see who he's signed in as
- **THEN** he's told that there's no connection, not that the backend isn't running
