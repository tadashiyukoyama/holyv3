# Channels: WhatsApp, Instagram, and Site Chat

This document defines the role of each public channel.

## WhatsApp

- preferred channel for confirmation, reminder, protocol, and relationship
- must have delivery status
- must not be "fire and forget"
- should be the fallback after phone capture

## Instagram

- SCS and Jundiai must remain distinguishable
- same channel code, different instance
- UI must show badge and filter by instance
- outbound must leave through the correct instance
- channel misconfiguration must be visible

## Site Chat

- public concierge
- visitor can be anonymous
- visitor can become identified
- sent does not mean viewed
- offline visitor must be handled safely
- if a phone is collected, the journey can move to WhatsApp

## Common channel rules

- channel is transport
- resolution is elsewhere
- no technical error strings exposed to users
- no channel should pretend to be another channel
