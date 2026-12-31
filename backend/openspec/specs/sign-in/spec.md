# sign-in Specification

## Purpose

Makes sure the backend only answers people who are signed in, and knows which person is asking. The app relies on it to find out who's signed in, and every other part of the backend relies on it to know whose data a request is about.

People sign in with Amazon Cognito, not with the backend. Cognito gives them an access token, which proves for a limited time who they are, and the app sends it with each request.

## Requirements

### Requirement: Someone signed in can find out who they are

The backend SHALL tell someone who's signed in the ID that Cognito gave them. The ID SHALL be the same each time they sign in, and different for each person. The backend SHALL take it only from their access token, never from anything else in the request.

#### Scenario: A signed-in person gets their own ID
- **WHEN** Sam and Alex are both signed in, and Sam asks who's signed in
- **THEN** the answer is Sam's ID

#### Scenario: Claiming to be someone else changes nothing
- **WHEN** Sam asks who's signed in, and the request also says it's from Alex
- **THEN** the answer is still Sam's ID

### Requirement: Everything needs someone signed in unless it's listed as open

The backend SHALL refuse every request that has no valid access token, before acting on anything else in it. The only exception SHALL be what's on a list of things open to anyone, so something new that isn't on the list is refused. A request for something that doesn't exist SHALL be refused the same way, so someone who isn't signed in can't find out what exists.

#### Scenario: A request without a token is refused
- **WHEN** someone asks who's signed in without sending a token
- **THEN** they're refused, and told that they need to sign in

#### Scenario: Something new that forgot about signing in is refused
- **WHEN** a new route is added without a word about signing in, and someone who isn't signed in uses it
- **THEN** they're refused, and the route does nothing

#### Scenario: What doesn't exist looks the same as what does
- **WHEN** someone who isn't signed in asks for something that doesn't exist
- **THEN** they get the same refusal as for something that does

### Requirement: Anyone can check that the backend is up

The backend SHALL tell anyone who asks that it's up, signed in or not, and nothing else about itself. This SHALL be the only thing on the list of what's open to anyone.

#### Scenario: The check works without signing in
- **WHEN** someone who isn't signed in checks whether the backend is up
- **THEN** it says that it is

### Requirement: Only a current access token from our own user pool and app is accepted

The backend SHALL check every token itself, even if something in front of it already has. It SHALL accept one only if all of these are true:

- It was signed by the user pool that the backend was told to trust, and hasn't been changed since.
- It was given out by that user pool, for the app that the backend was told to trust.
- It hasn't expired.
- It's an access token, not another kind that Cognito gives out.

There SHALL be no setting that loosens any of these.

#### Scenario: A forged token is refused
- **WHEN** a token has all the right details but was signed with someone else's key, even one that uses the name of the real key
- **THEN** the request is refused

#### Scenario: A changed token is refused
- **WHEN** Sam puts Alex's ID in his own token
- **THEN** the request is refused

#### Scenario: An expired token is refused
- **WHEN** a token ran out a minute ago
- **THEN** the request is refused

#### Scenario: The wrong kind of token is refused
- **WHEN** someone sends the ID token they got when they signed in, instead of the access token
- **THEN** the request is refused

#### Scenario: A token for another app is refused
- **WHEN** a token is from the right user pool, but for a different app
- **THEN** the request is refused

#### Scenario: A token from another user pool is refused
- **WHEN** a token is from a different user pool
- **THEN** the request is refused

### Requirement: A refusal doesn't say what was wrong with the token

Every request refused because of its token SHALL get the same answer, whether the token was missing, unreadable, forged, expired or for something else. Tokens SHALL never appear in an answer, in the backend's output or in what it records about requests.

#### Scenario: Forged and expired tokens get the same answer
- **WHEN** one request has a forged token, another an expired one and another none
- **THEN** all three get exactly the same answer

#### Scenario: A refused token isn't kept anywhere
- **WHEN** a request is refused because its token has expired
- **THEN** the token isn't in the backend's output or in its record of the request

### Requirement: When a token can't be checked, nobody is let in and the sender is told to try again

The backend needs the user pool's public keys to check a token. When it can't get them, it SHALL let nobody in, and SHALL say that it can't check right now, which is a different answer from a refusal. So the app knows not to ask the person to sign in again. It SHALL try to get the keys again with a later request. Once it has them, it SHALL keep checking tokens signed with them without needing to reach Cognito.

#### Scenario: While Cognito can't be reached, a valid token gets "try again", not "sign in"
- **WHEN** Sam sends a valid token, and the backend has never been able to get the keys
- **THEN** he isn't let in, and is told to try again rather than to sign in

#### Scenario: It recovers without a restart
- **WHEN** Cognito can be reached again, and Sam sends the same token
- **THEN** he's told his ID

### Requirement: The backend doesn't start without knowing which user pool and app to trust

The backend SHALL be told which user pool and which app to trust when it starts. If either is missing or empty, or the user pool's ID isn't a possible one, it SHALL stop without answering any request, and say which one to fix. It SHALL never guess or fall back to another one.

#### Scenario: Without an app to trust, it stops and says so
- **WHEN** the backend is started with a user pool but no app
- **THEN** it stops, and says that the app is missing

### Requirement: Web pages from other addresses can't use the backend

The backend SHALL NOT let a web page from another address read its answers or send it a token.

#### Scenario: Another site's page can't find out who's signed in
- **WHEN** a page from another address asks, in someone's browser, who's signed in
- **THEN** the backend doesn't give the browser permission, so the page gets nothing
