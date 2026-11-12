"""RegionMatcher 链式匹配回归（依赖 seed_regions 的 153 条真实区划）。"""

import pytest
from django.core.management import call_command

from apps.common.choices import GeoPrecision
from apps.common.importers.region_match import RegionMatcher
from apps.geo.models import Region


@pytest.fixture(scope="module")
def matcher(django_db_setup, django_db_blocker):
    with django_db_blocker.unblock():
        call_command("seed_regions", verbosity=0)
        yield RegionMatcher()


@pytest.mark.django_db
class TestRegionMatcher:
    def test_district_chain(self, matcher):
        result = matcher.match("山东省 泰安市泰山区")
        assert result.region.adcode == 370902
        assert result.precision == GeoPrecision.DISTRICT
        assert result.issue is None

    def test_functional_zone_alias(self, matcher):
        result = matcher.match("烟台黄渤海新区")
        assert result.precision == GeoPrecision.DISTRICT
        assert "黄渤海新区" in result.note

    def test_town_adsorbs_district_centroid(self, matcher):
        result = matcher.match("济南市章丘区明水街道")
        assert result.precision == GeoPrecision.TOWN
        assert result.region.adcode == 370114

    def test_out_of_province_falls_back_with_issue(self, matcher):
        result = matcher.match("江苏省 连云港市 海州区")
        assert result.region.adcode == 370000
        assert result.issue == "region_out_of_scope"

    def test_province_wide_text(self, matcher):
        result = matcher.match("山东省（全省）")
        assert result.region.adcode == 370000
        assert result.issue is None
        assert "省级兜底" in result.note

    def test_unknown_text_issue_not_silent(self, matcher):
        result = matcher.match("某个查无此地的地方")
        assert result.region.adcode == 370000
        assert result.issue == "region_unmatched"

    def test_coordinates_prefer_centroid(self, matcher):
        region = Region.objects.get(adcode=370902)
        result = matcher.match("泰安市泰山区")
        lng, lat = matcher.coordinates(result)
        expected_lng = float(region.centroid_lng or region.center_lng)
        expected_lat = float(region.centroid_lat or region.center_lat)
        assert (lng, lat) == (expected_lng, expected_lat)
