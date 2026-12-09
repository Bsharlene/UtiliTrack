import React, { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Banner } from './ui';
import { getNotices } from '../data/api';

/** Shows the newest published admin notice for this user's role. */
export default function NoticeBanner({ role }) {
  const [notice, setNotice] = useState(null);
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      getNotices(role)
        .then((list) => alive && setNotice(list[0] || null))
        .catch(() => alive && setNotice(null));
      return () => { alive = false; };
    }, [role]),
  );
  if (!notice) return null;
  return <Banner tone="info" icon="megaphone" title={notice.title}>{notice.body}</Banner>;
}
