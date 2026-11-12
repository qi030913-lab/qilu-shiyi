"""导入器纯函数单测：映射表、标题/课程清洗、parser 文档级默认分类。"""

import pytest

from apps.common.importers import (
    parser_huiguan,
    parser_kaoshu,
    parser_taian,
    parser_xiaxi,
)
from apps.common.importers.base import ENTRY_HEAD_RE, clean_course, clean_title
from apps.common.importers.mapping import map_category


def test_map_category_explicit_hits():
    assert map_category("乡野食味") == "food"
    assert map_category("岁时礼俗") == "festival"
    assert map_category("俗语与谚语") == "dialect"
    assert map_category("典籍溯源") == "legend"
    assert map_category("文化原创（数字作品）") == "innovation"


def test_map_category_unknown_returns_none_never_silent_default():
    assert map_category("山陕会馆") is None
    assert map_category("不存在的分类") is None


def test_parser_default_categories():
    # 会馆文档靠文档级默认归入 street，其余 parser 无默认（未命中即待审）
    assert parser_huiguan.DEFAULT_CATEGORY == "street"
    assert parser_taian.DEFAULT_CATEGORY is None
    assert parser_xiaxi.DEFAULT_CATEGORY is None
    assert parser_kaoshu.DEFAULT_CATEGORY == "legend"


def test_clean_title_strips_residue():
    assert clean_title("10 .姊妹松") == "姊妹松"
    assert clean_title("10. 10 .姊妹松") == "姊妹松"
    assert clean_title("普通标题") == "普通标题"


def test_entry_head_allows_space_before_dot():
    # 泰安文档真实脏数据：编号与点号之间有空格
    match = ENTRY_HEAD_RE.match("10 .姊妹松")
    assert match is not None
    assert match.group(1) == "10"
    assert match.group(2) == "姊妹松"


@pytest.mark.parametrize(
    "raw,expected",
    [
        ("《齐鲁历史与文化》", "齐鲁历史与文化"),
        ("《齐鲁历史与文化》实践周", "齐鲁历史与文化"),
        (" 齐鲁历史与文化 》", "齐鲁历史与文化"),
    ],
)
def test_clean_course_order(raw, expected):
    # 必须先去实践周后缀再剥书名号，否则尾括号残留
    assert clean_course(raw) == expected
