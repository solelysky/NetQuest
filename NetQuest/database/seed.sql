-- =====================================================================
--  NetQuest database – starting data (topics, 8 challenges, achievements)
--  Run AFTER schema.sql. Safe to run again (INSERT IGNORE skips what exists).
-- =====================================================================
USE netquest;

INSERT IGNORE INTO topics (id, name, sort_order) VALUES
  (1, 'IP Addressing', 1),
  (2, 'Subnetting',    2),
  (3, 'VLANs',         3),
  (4, 'DNS / DHCP',    4);

-- Rule types used in "solution":
--   equals    the field must be exactly this value
--   one_of    the field must be one of these values
--   in_subnet the IP must be inside this network (CIDR); not_in lists IPs it must avoid
INSERT IGNORE INTO challenges (id, level_no, title, topic_id, difficulty, ticket, scenario, solution, xp_reward) VALUES
(1, 1, 'Wrong IP address', 1, 'Easy',
 'PC-02 cannot reach any other device.',
 '{"devices":[{"id":"R1","type":"router","ip":"192.168.1.1","mask":"255.255.255.0"},{"id":"SW1","type":"switch"},{"id":"PC-01","type":"pc","ip":"192.168.1.10","mask":"255.255.255.0","gateway":"192.168.1.1"},{"id":"PC-02","type":"pc","ip":"192.168.2.15","mask":"255.255.255.0","gateway":"192.168.1.1"}],"links":[["R1","SW1"],["SW1","PC-01"],["SW1","PC-02"]],"faulty":"PC-02","editable":["ip","mask","gateway"]}',
 '{"rules":[{"field":"ip","in_subnet":"192.168.1.0/24","not_in":["192.168.1.1","192.168.1.10"]}]}',
 100),
(2, 2, 'Incorrect default gateway', 1, 'Easy',
 'PC-03 cannot access the network.',
 '{"devices":[{"id":"R1","type":"router","ip":"192.168.1.1","mask":"255.255.255.0"},{"id":"SW1","type":"switch"},{"id":"PC-01","type":"pc","ip":"192.168.1.10","mask":"255.255.255.0","gateway":"192.168.1.1"},{"id":"PC-02","type":"pc","ip":"192.168.1.20","mask":"255.255.255.0","gateway":"192.168.1.1"},{"id":"PC-03","type":"pc","ip":"192.168.1.25","mask":"255.255.255.0","gateway":"192.168.2.1"}],"links":[["R1","SW1"],["SW1","PC-01"],["SW1","PC-02"],["SW1","PC-03"]],"faulty":"PC-03","editable":["ip","mask","gateway"]}',
 '{"rules":[{"field":"gateway","equals":"192.168.1.1"}]}',
 150),
(3, 3, 'Duplicate IP address', 1, 'Medium',
 'PC-02 and PC-04 keep losing their connection. Windows reports an IP address conflict.',
 '{"devices":[{"id":"R1","type":"router","ip":"192.168.1.1","mask":"255.255.255.0"},{"id":"SW1","type":"switch"},{"id":"PC-01","type":"pc","ip":"192.168.1.10","mask":"255.255.255.0","gateway":"192.168.1.1"},{"id":"PC-02","type":"pc","ip":"192.168.1.20","mask":"255.255.255.0","gateway":"192.168.1.1"},{"id":"PC-03","type":"pc","ip":"192.168.1.30","mask":"255.255.255.0","gateway":"192.168.1.1"},{"id":"PC-04","type":"pc","ip":"192.168.1.20","mask":"255.255.255.0","gateway":"192.168.1.1"}],"links":[["R1","SW1"],["SW1","PC-01"],["SW1","PC-02"],["SW1","PC-03"],["SW1","PC-04"]],"faulty":"PC-04","editable":["ip"]}',
 '{"rules":[{"field":"ip","in_subnet":"192.168.1.0/24","not_in":["192.168.1.1","192.168.1.10","192.168.1.20","192.168.1.30"]}]}',
 150),
(4, 4, 'Wrong subnet mask', 2, 'Medium',
 'PC-02 shows a connected cable but cannot reach the router.',
 '{"devices":[{"id":"R1","type":"router","ip":"192.168.1.1","mask":"255.255.255.0"},{"id":"SW1","type":"switch"},{"id":"PC-02","type":"pc","ip":"192.168.1.50","mask":"255.255.255.252","gateway":"192.168.1.1"}],"links":[["R1","SW1"],["SW1","PC-02"]],"faulty":"PC-02","editable":["ip","mask","gateway"]}',
 '{"rules":[{"field":"mask","equals":"255.255.255.0"}]}',
 200),
(5, 5, 'Choose the right subnet size', 2, 'Hard',
 'The Sales network needs 50 hosts, but only 14 devices can connect. Pick the smallest mask that fits all 50.',
 '{"network":"192.168.10.0","hosts_needed":50,"current_mask":"255.255.255.240","devices":[{"id":"R1","type":"router","ip":"192.168.10.1"},{"id":"SW1","type":"switch"},{"id":"SALES-LAN","type":"pc-group","count":50}],"links":[["R1","SW1"],["SW1","SALES-LAN"]],"faulty":"R1","editable":["mask"]}',
 '{"rules":[{"field":"mask","equals":"255.255.255.192"}]}',
 250),
(6, 6, 'Wrong VLAN assignment', 3, 'Medium',
 'PC-02 is in Accounting but cannot reach the Accounting server SRV-1.',
 '{"devices":[{"id":"SW1","type":"switch","ports":[{"port":"Fa0/1","vlan":20,"device":"SRV-1"},{"port":"Fa0/2","vlan":10,"device":"PC-02"}]},{"id":"SRV-1","type":"server","ip":"192.168.20.10","vlan":20},{"id":"PC-02","type":"pc","ip":"192.168.20.25","vlan":10}],"links":[["SW1","SRV-1"],["SW1","PC-02"]],"faulty":"SW1","editable":["port_vlan"],"port":"Fa0/2"}',
 '{"rules":[{"field":"port_vlan","equals":20}]}',
 250),
(7, 7, 'DHCP not giving addresses', 4, 'Medium',
 'New computers get an address starting with 169.254 and cannot get online.',
 '{"devices":[{"id":"R1","type":"router","ip":"192.168.1.1","mask":"255.255.255.0","dhcp":{"enabled":true,"pool_start":"192.168.2.100","pool_end":"192.168.2.200"}},{"id":"SW1","type":"switch"},{"id":"PC-03","type":"pc","ip":"169.254.7.12","mode":"dhcp"}],"links":[["R1","SW1"],["SW1","PC-03"]],"faulty":"R1","editable":["dhcp_enabled","pool_start","pool_end"]}',
 '{"rules":[{"field":"dhcp_enabled","equals":true},{"field":"pool_start","in_subnet":"192.168.1.0/24"},{"field":"pool_end","in_subnet":"192.168.1.0/24"}]}',
 300),
(8, 8, 'DNS server not responding', 4, 'Hard',
 'Users can ping 8.8.8.8 but websites will not open by name.',
 '{"devices":[{"id":"R1","type":"router","ip":"192.168.1.1","mask":"255.255.255.0"},{"id":"SW1","type":"switch"},{"id":"PC-01","type":"pc","ip":"192.168.1.10","mask":"255.255.255.0","gateway":"192.168.1.1","dns":"192.168.1.99"}],"links":[["R1","SW1"],["SW1","PC-01"]],"faulty":"PC-01","editable":["dns"]}',
 '{"rules":[{"field":"dns","one_of":["192.168.1.1","8.8.8.8"]}]}',
 400);

INSERT IGNORE INTO achievements (id, code, title, description) VALUES
  (1, 'first_fix',     'First Fix',     'Solve your first challenge'),
  (2, 'gateway_guru',  'Gateway Guru',  'Fix a default gateway problem'),
  (3, 'perfect_score', 'Perfect Score', 'Finish a challenge with 100% accuracy'),
  (4, 'subnet_slayer', 'Subnet Slayer', 'Solve 2 subnetting challenges'),
  (5, 'vlan_master',   'VLAN Master',   'Reach 90% accuracy in VLANs'),
  (6, 'dns_detective', 'DNS Detective', 'Reach 90% accuracy in DNS / DHCP');
