export const CLIENT_EVENTS = {
  CONSULTATION_JOIN: 'consultation:join',
  CHAT_SEND:         'chat:send',
  CHAT_TYPING:       'chat:typing',
  CHAT_READ:         'chat:read',
  RTC_OFFER:         'rtc:offer',
  RTC_ANSWER:        'rtc:answer',
  RTC_ICE:           'rtc:ice',
  RTC_BYE:           'rtc:bye',
  NOTIF_SUBSCRIBE:   'notification:subscribe',
  TOGGLE_SUBSCRIBE:  'toggle:subscribe',
};

export const SERVER_EVENTS = {
  CONSULTATION_JOINED: 'consultation:joined',
  CONSULTATION_LEFT:   'consultation:left',
  CHAT_NEW:            'chat:new',
  CHAT_TYPING:         'chat:typing',
  CHAT_READ:           'chat:read',
  RTC_OFFER:           'rtc:offer',
  RTC_ANSWER:          'rtc:answer',
  RTC_ICE:             'rtc:ice',
  RTC_BYE:             'rtc:bye',
  NOTIF_SUBSCRIBED:    'notification:subscribed',
  NOTIF_NEW:           'notification:new',
  TOGGLE_CHANGED:      'toggle:changed',
};