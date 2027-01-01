# sign-in Specification

## Purpose

Lets the user sign in on their phone with an email and a password, and shows who the backend says they are. Accounts are kept by Amazon Cognito, which is given the sign-in, and the backend then says whose it is. Nothing else in the app needs it yet.

## Requirements

### Requirement: The rest of the app works without signing in

Everything else in the app SHALL work the same whether or not someone is signed in, and with no connection or backend. Signing in SHALL only be offered when the app was built knowing its backend, user pool and app client. If any of them is missing, nothing about signing in is offered.

#### Scenario: A workout can be logged with nobody signed in and no connection

- **WHEN** nobody is signed in, the phone has no connection, and the user logs and finishes a workout
- **THEN** it's saved and shows in History

#### Scenario: Without its settings, the app doesn't offer signing in

- **WHEN** the app was built without the backend's address
- **THEN** there's no way to sign in, and everything else works

### Requirement: The network is only used for signing in

The app SHALL contact only Cognito and our own backend, and only to sign someone in, keep them signed in, find out who they are, or sign them out. It SHALL contact neither until the user goes to sign in or see who's signed in. Nothing the user records SHALL be sent.

#### Scenario: Using the rest of the app sends nothing

- **WHEN** Sam is signed in, opens the app, and finishes a workout
- **THEN** nothing is sent to anyone

### Requirement: The user can sign in with their email and password

The user SHALL be able to sign in with the email and password of an account they were given. The app SHALL show that it's signing in from the moment it starts, and start only once however often it's asked meanwhile. Spaces around the email don't matter. An account can't be created in the app.

#### Scenario: The right email and password sign in

- **WHEN** Sam enters his email, with a space after it, and his password
- **THEN** he's signed in

#### Scenario: Asking twice signs in once

- **WHEN** Sam asks to sign in twice in quick succession
- **THEN** he's signed in once, and sees no error

#### Scenario: Leaving while it's signing in doesn't stop it

- **WHEN** Sam leaves while he's being signed in, and comes back after it's done
- **THEN** he's signed in

### Requirement: The password is never sent to sign in, and never saved

On a phone, the app SHALL prove to Cognito that the user knows their password without sending it. If the phone can't make secure random numbers for that, signing in SHALL fail rather than use weaker ones. A newly chosen password is sent to Cognito once, to set it. No password SHALL be saved anywhere by the app.

#### Scenario: Signing in doesn't send the password

- **WHEN** Sam signs in on his phone
- **THEN** his password isn't in anything that's sent, or in anything the app saved

#### Scenario: Without secure random numbers, nobody can sign in

- **WHEN** the phone can't make secure random numbers, and Sam tries to sign in
- **THEN** nothing is sent, and he's told that he can't sign in securely on this phone

### Requirement: A temporary password is replaced with one the user chooses

Someone who signs in with a temporary password SHALL have to choose their own before they're signed in. They enter it twice, and it's only used if both match, since a mistyped one can't be reset in the app. If Cognito refuses it, the app SHALL say why and let them try another. If they leave before choosing one, they start again with the temporary one.

#### Scenario: Choosing a password finishes signing in

- **WHEN** Alex signs in with a temporary password, and enters the same new password twice
- **THEN** Alex is signed in, and the new password works from then on

#### Scenario: Two different passwords aren't accepted

- **WHEN** the two new passwords Alex entered differ
- **THEN** Alex is told, and the password isn't changed

#### Scenario: A password that's too weak can be replaced with another

- **WHEN** Cognito refuses Alex's new password for being too short
- **THEN** Alex is told that, and can enter another without signing in again

#### Scenario: Leaving halfway doesn't sign in

- **WHEN** Alex leaves before choosing a password, and comes back
- **THEN** nobody is signed in, and Alex can sign in with the temporary password again

### Requirement: Someone signed in sees who the backend says they are

The app SHALL show the ID that the backend answers with for whoever is signed in, and never one from anywhere else. When the backend doesn't give one, the app SHALL say why and let the user ask again. They stay signed in meanwhile.

#### Scenario: The backend's answer is shown

- **WHEN** Sam signs in, and the backend answers with his ID
- **THEN** he sees that ID

#### Scenario: Without an answer, no ID is shown

- **WHEN** Sam is signed in, and the backend isn't running
- **THEN** he sees that he's signed in but that the backend didn't answer, with no ID, and can ask again

#### Scenario: A late answer isn't shown for someone else

- **WHEN** Sam signs out while the backend is still answering, and Alex signs in
- **THEN** Alex never sees Sam's ID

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

### Requirement: The user stays signed in

Someone signed in SHALL stay signed in when the app or phone restarts, without entering their password again. The app SHALL renew the sign-in by itself when it runs out, and each time keep the newest one Cognito gave it. Only signing out, or Cognito saying that the sign-in is no longer valid, ends it. A lost connection or a failing server doesn't.

#### Scenario: Still signed in the next day

- **WHEN** Sam signed in yesterday and restarts the app
- **THEN** he's signed in, and sees his ID

#### Scenario: Renewing works again after Cognito replaces the sign-in

- **WHEN** the sign-in is renewed, Cognito replaces what renews it, and it runs out again
- **THEN** the replacement is used, and Sam is still signed in

#### Scenario: No connection doesn't sign anyone out

- **WHEN** the sign-in has run out and the phone has no connection
- **THEN** Sam is told that there's no connection, and is signed in once it's back

#### Scenario: A sign-in that Cognito ended has to be made again

- **WHEN** Sam's sign-in was cancelled in Cognito and has to be renewed
- **THEN** he's told that he was signed out, and can sign in again

### Requirement: The sign-in is kept in the phone's secure storage

What keeps the user signed in SHALL be saved only in the iPhone's secure storage, readable only while the phone is unlocked, and never copied to another phone. If it can't be saved there, the user SHALL be told and not be signed in. If it can't be read, they SHALL be told that, not that nobody is signed in.

#### Scenario: A sign-in that can't be saved doesn't count

- **WHEN** Sam's password is right, but the secure storage fails partway through saving
- **THEN** he's told that the sign-in couldn't be saved, nobody is signed in after a restart, and he can try again

#### Scenario: Failing to read isn't mistaken for signed out

- **WHEN** Sam is signed in, and the secure storage can't be read
- **THEN** he's told so and can try again, and he's still signed in once it can be read

### Requirement: Signing out works without a connection

Signing out SHALL remove everything that keeps the user signed in from the phone straight away, even with no connection. With one, the app SHALL also ask Cognito to cancel the sign-in, so that a copy of it can't be renewed. If it can't be removed from the phone, the user SHALL be told, and can try again. What they've recorded isn't affected.

#### Scenario: Signed out with no connection

- **WHEN** Sam signs out with no connection, and restarts the app
- **THEN** nobody is signed in, and his workouts are still there

#### Scenario: Someone else can sign in afterwards

- **WHEN** Sam signs out and Alex signs in
- **THEN** Alex is signed in, and nothing of Sam's sign-in is left

### Requirement: Settings that would make signing in unsafe are refused

The app SHALL refuse to sign anyone in, and say which setting is wrong, if a setting isn't a possible one, or if the connection to the backend wouldn't be encrypted, unless the backend is on the same device. A stand-in for Cognito, which is only for testing, SHALL only be accepted in a browser, and only on the same computer. Everything else in the app still works.

#### Scenario: A phone refuses a stand-in for Cognito

- **WHEN** the app on a phone was built with the address of a stand-in, even one on the same device
- **THEN** nobody can sign in, and the screen says which setting is wrong

#### Scenario: A backend without encryption is refused

- **WHEN** the app was built with a backend on another computer whose address isn't encrypted
- **THEN** nobody can sign in, and the screen says which setting is wrong

#### Scenario: A stand-in on another computer is refused

- **WHEN** the app runs in a browser with a stand-in at another computer's address
- **THEN** nobody can sign in, and nothing is sent there

### Requirement: After choosing a password, the user is told which one to use

If the app can't tell whether a new password was set, it SHALL say that it may already work, and to sign in with it first, and with the temporary one only if that's refused. While the app stays open, it SHALL keep saying so for that email, even after a failed try or leaving, until Cognito accepts a password for it. If Cognito accepts the new password but asks for a step the app doesn't have, the app SHALL also say that the new password is the one to use from now on.

#### Scenario: A lost answer doesn't lock anyone out

- **WHEN** Cognito sets Alex's new password, but its answer is lost
- **THEN** Alex is told that the new password may already work and to try it first, and signs in with it

#### Scenario: The temporary password still works if the new one wasn't set

- **WHEN** Alex chooses a password with no connection, and the new one is refused once it's back
- **THEN** Alex is still told to use the temporary one if the new one is refused, and can sign in with it and choose again

#### Scenario: Leaving doesn't lose the advice

- **WHEN** the answer about Alex's new password is lost, and Alex leaves and comes back
- **THEN** Alex is still told that the new password may already work

#### Scenario: Taking too long doesn't mean the password wasn't set

- **WHEN** Cognito says that Alex's sign-in can no longer be used to choose a password
- **THEN** Alex is told to try the new password first

#### Scenario: A step after choosing a password says which password to use

- **WHEN** Cognito accepts Alex's new password, and then asks for an emailed code
- **THEN** Alex is told that the account needs a step this app doesn't have, and that the new password is the one to use from now on

### Requirement: A lost or old answer isn't mistaken for a real one

While signing in, an answer from Cognito that doesn't fully arrive SHALL count as no connection, unless enough arrived to tell that Cognito isn't working. The app SHALL only say that an account needs another step if Cognito named one. An answer that the phone saved earlier, from Cognito or the backend, SHALL never count as a new one.

#### Scenario: Half an answer isn't called a missing step

- **WHEN** Sam signs in, and the connection drops partway through Cognito's answer
- **THEN** he's told that there's no connection, not that his account needs another step

#### Scenario: A saved answer doesn't hide that there's no connection

- **WHEN** the phone still has an earlier answer from Cognito, has no connection now, and Sam opens the app to see who he's signed in as
- **THEN** he's told that there's no connection, not that the backend isn't running

### Requirement: A refusal after a lost answer isn't called a wrong password

If an answer is lost while signing in, and Cognito then refuses the same request sent again, that may only be because it accepted the first one. The app SHALL then say that there was a connection problem and to try again, not that the password is wrong or why Cognito refused. An answer lost in an earlier try, or in an earlier step of the same one, SHALL NOT change what a refusal means.

#### Scenario: The right password isn't called wrong after a lost answer

- **WHEN** Cognito accepts Sam's password but its answer is lost, and it refuses the same request sent again
- **THEN** he's told that there was a connection problem and to try again, not that the email or password is wrong

#### Scenario: A lost answer doesn't hide a wrong password in the next try

- **WHEN** an answer was lost in Sam's last try, and he now enters a wrong password and every answer arrives
- **THEN** he's told straight away that the email or password is wrong
