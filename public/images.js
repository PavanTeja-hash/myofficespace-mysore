/*
  MyOfficeSpace image registry. Every image is looked up here by key.
  Each entry: [HD url, HD fallback]. All images are 2400px wide HD.
  PLACEHOLDERS: BHIVE and stock photos are placeholders, replace with MyOfficeSpace photos before launch.
  Every image below is an HD stock placeholder (Unsplash / Pexels). MyOfficeSpace's own listing photos were too low resolution for HD use.
  MOS_IMG(key, width) returns a resized URL so thumbnails load fast and the lightbox gets full HD.
*/
(function () {
  var us = function (id) { return 'https://images.unsplash.com/photo-' + id + '?auto=format&fit=crop&q=85&w={w}'; };
  var px = function (id) { return 'https://images.pexels.com/photos/' + id + '/pexels-photo-' + id + '.jpeg?auto=compress&cs=tinysrgb&w={w}'; };
  window.MOS_IMAGES = {
    officeBright:  [us('1497366216548-37526070297c'), px('1170412')],
    officePlants:  [us('1497366811353-6870744d04b2'), px('380768')],
    lounge:        [us('1524758631624-e2822e304c36'), us('1497366811353-6870744d04b2')],
    workspace:     [us('1497215842964-222b430dc094'), us('1497366216548-37526070297c')],
    meetingRoom:   [us('1431540015161-0bf868a2d407'), us('1517502884422-41eaead166d4')],
    boardroom:     [us('1517502884422-41eaead166d4'), us('1431540015161-0bf868a2d407')],
    windows:       [us('1462826303086-329426d1aef5'), us('1497366216548-37526070297c')],
    cowork:        [us('1504384308090-c894fdcc538d'), px('3184292')],
    desks:         [us('1527192491265-7e15c55b1ed2'), us('1497215842964-222b430dc094')],
    team:          [px('3184465'), us('1522071820081-009f0129c71c')],
    teamTable:     [px('3184418'), us('1519389950473-47ba0277781c')],
    teamMeet:      [px('3183150'), us('1556761175-5973dc0f32e7')],
    teamLaptops:   [us('1522071820081-009f0129c71c'), px('3184292')],
    cafe:          [us('1554118811-1e0d58224f24'), px('1307698')],
    freelance:     [us('1559136555-9303baea8ebd'), px('1181406')],
    startup:       [px('3184339'), us('1522071820081-009f0129c71c')],
    growing:       [px('3182812'), px('3184465')],
    enterprise:    [us('1542744173-8e7e53415bb0'), us('1517502884422-41eaead166d4')],
    fitout:        [us('1497366811353-6870744d04b2'), us('1497366216548-37526070297c')]
  };
  window.MOS_IMG = function (url, w) { return url.replace('{w}', w || 2400); };
  window.MOS_SLOTS = {
    hero:  ['officeBright', 'officePlants', 'windows', 'lounge'],
    zones: { reception: 'windows', hot: 'cowork', dedicated: 'desks', cabins: 'workspace', meeting: 'meetingRoom',
             booths: 'teamLaptops', pantry: 'cafe', lounge: 'lounge', terrace: 'teamTable' },
    centres: { cohabitat: ['officeBright', 'team', 'lounge'], alpha: ['officePlants', 'boardroom', 'cowork'], magnum: ['windows', 'teamMeet', 'desks'] },
    studioAfter: 'officeBright',
    grow: 'workspace',
    day: ['desks', 'meetingRoom', 'cafe', 'windows'],
    gallery: ['officePlants', 'team', 'meetingRoom', 'lounge', 'teamTable', 'desks', 'windows', 'teamMeet', 'cowork'],
    captions: { officePlants: 'Open floor', team: 'Team days', meetingRoom: 'Meeting room', lounge: 'Lounge', teamTable: 'Huddles',
                desks: 'Dedicated desks', windows: 'Daylight', teamMeet: 'Reviews', cowork: 'Hot desks' }
  };
})();
