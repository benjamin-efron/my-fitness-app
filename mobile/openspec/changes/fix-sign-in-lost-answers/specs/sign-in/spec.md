# Spec Delta

## ADDED Requirements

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

While signing in, an answer from Cognito that doesn't fully arrive SHALL count as no connection. The app SHALL only say that an account needs another step if Cognito named one. An answer that the phone saved earlier, from Cognito or the backend, SHALL never count as a new one.

#### Scenario: Half an answer isn't called a missing step

- **WHEN** Sam signs in, and the connection drops partway through Cognito's answer
- **THEN** he's told that there's no connection, not that his account needs another step

#### Scenario: A saved answer doesn't hide that there's no connection

- **WHEN** the phone still has an earlier answer from Cognito, has no connection now, and Sam opens the app to see who he's signed in as
- **THEN** he's told that there's no connection, not that the backend isn't running

## MODIFIED Requirements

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
